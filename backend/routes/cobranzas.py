from flask import Blueprint, request, jsonify
from models import db, Cobranza, Cuota, Venta, Cliente, CierreCaja
from auth import token_required, supervisor_required
from datetime import datetime, date
from sqlalchemy.orm import joinedload

def _parse_date(value, default=None):
    if value is None:
        return default
    if isinstance(value, date):
        return value
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, str):
        try:
            return datetime.fromisoformat(value).date()
        except Exception:
            pass
    return default or date.today()

def _generar_numero_recibo(prefix="RCP"):
    timestamp = datetime.utcnow().strftime("%Y%m%d%H%M%S%f")
    return f"{prefix}-{timestamp}"

cobranzas_bp = Blueprint('cobranzas', __name__, url_prefix='/api/cobranzas')

@cobranzas_bp.route('', methods=['GET'])
@token_required
def get_cobranzas(current_user):
    """GET /api/cobranzas - Lista todas las cobranzas"""
    cobranzas = (Cobranza.query
                 .options(joinedload(Cobranza.cuota).joinedload(Cuota.venta).joinedload(Venta.cliente))
                 .order_by(Cobranza.fecha_creacion.desc())
                 .all())
    resultado = []
    for cob in cobranzas:
        data = cob.to_dict()
        if cob.cuota and cob.cuota.venta:
            venta = cob.cuota.venta
            data['venta_id'] = venta.id
            if venta.cliente:
                cliente = venta.cliente
                data['cliente_nombre'] = f"{cliente.nombre or ''} {cliente.apellido or ''}".strip()
                data['cliente_id'] = cliente.id
        resultado.append(data)
    return jsonify(resultado), 200

@cobranzas_bp.route('', methods=['POST'])
@token_required
def create_cobranza(current_user):
    """POST /api/cobranzas - Registra nueva cobranza"""
    data = request.get_json()
    
    numero_recibo = data.get('numero_recibo') or _generar_numero_recibo()

    cobranza = Cobranza(
        numero_recibo=numero_recibo,
        cuota_id=data.get('cuota_id'),
        fecha_cobro=datetime.fromisoformat(data.get('fecha_cobro', str(date.today()))).date(),
        cobrador_id=current_user.id,
        concepto=data.get('concepto'),
        importe_cuota=data.get('importe_cuota'),
        iva_cobrado=data.get('iva_cobrado', 0),
        interes_cobrado=data.get('interes_cobrado', 0),
        otros_cargos=data.get('otros_cargos', 0),
        descuento_capital=data.get('descuento_capital', 0),
        descuento_interes=data.get('descuento_interes', 0)
    )
    
    # Calcular totales
    cobranza.subtotal = (cobranza.importe_cuota + cobranza.interes_cobrado + cobranza.otros_cargos -
                        cobranza.descuento_capital - cobranza.descuento_interes)
    cobranza.total_cobrado = cobranza.subtotal + cobranza.iva_cobrado
    
    # Actualizar cuota
    cuota = Cuota.query.get(cobranza.cuota_id)
    if cuota:
        cuota.estado = 'Pagada'
        cobranza.nuevo_saldo = 0
    
    db.session.add(cobranza)
    db.session.commit()
    
    return jsonify(cobranza.to_dict()), 201

@cobranzas_bp.route('/cuotas-vencidas', methods=['GET'])
@token_required
def get_cuotas_vencidas(current_user):
    """GET /api/cobranzas/cuotas-vencidas - Obtiene cuotas vencidas"""
    fraccion_id = request.args.get('fraccion_id', type=int)
    manzana_num = request.args.get('manzana', type=int)
    lote_num = request.args.get('lote', type=int)
    
    if not (fraccion_id and manzana_num and lote_num):
        return jsonify({'error': 'Fracción, manzana y lote requeridos'}), 400
    
    from models import Manzana, Lote
    
    manzana = Manzana.query.filter_by(fraccion_id=fraccion_id, numero=manzana_num).first()
    if not manzana:
        return jsonify({'error': 'Manzana no encontrada'}), 404
    
    lote = Lote.query.filter_by(manzana_id=manzana.id, id=lote_num).first()
    if not lote:
        return jsonify({'error': 'Lote no encontrado'}), 404
    
    hoy = date.today()
    
    # Obtener cuotas vencidas y del mes actual
    cuotas = Cuota.query.join(Venta).filter(
        Venta.lote_id == lote.id,
        Venta.estado.in_(['Vendido', 'Activo']),
        Cuota.estado.in_(['Pendiente', 'Vencida']),
        Cuota.fecha_vencimiento <= date(hoy.year, hoy.month, 28)
    ).all()
    
    return jsonify([c.to_dict() for c in cuotas]), 200

@cobranzas_bp.route('/cliente/<int:cliente_id>/cuotas', methods=['GET'])
@token_required
def get_cliente_cuotas(current_user, cliente_id):
    """GET /api/cobranzas/cliente/<cliente_id>/cuotas - Obtiene cuotas pendientes de cliente"""
    cuotas = Cuota.query.join(Venta).filter(
        Venta.cliente_id == cliente_id,
        Venta.estado.in_(['Vendido', 'Activo']),
        Cuota.estado.in_(['Pendiente', 'Vencida'])
    ).all()
    
    return jsonify([c.to_dict() for c in cuotas]), 200

@cobranzas_bp.route('/registrar-multiple', methods=['POST'])
@token_required
def registrar_cobranzas_multiples(current_user):
    """POST /api/cobranzas/registrar-multiple - Registra múltiples cuotas"""
    data = request.get_json()
    cuotas_ids = data.get('cuotas_ids')
    cuotas_detalle = data.get('cuotas')
    fecha_cobro = _parse_date(data.get('fecha_cobro'), date.today())
    concepto_base = data.get('concepto') or 'Cobranza de cuotas'
    cobrador_id = data.get('cobrador_id') or current_user.id
    otros_global = float(data.get('otros_cargos') or 0)

    total_cobrado = 0
    total_iva = 0
    total_interes = 0
    recibos = []

    if cuotas_detalle and isinstance(cuotas_detalle, list):
        for idx, cuota_info in enumerate(cuotas_detalle, start=1):
            cuota_id = cuota_info.get('cuota_id')
            cuota = Cuota.query.get(cuota_id)
            if not cuota:
                continue

            capital = float(cuota_info.get('capital') if cuota_info.get('capital') is not None else cuota.capital or 0)
            interes = float(cuota_info.get('interes') if cuota_info.get('interes') is not None else cuota.interes or 0)
            iva = float(cuota_info.get('iva') if cuota_info.get('iva') is not None else cuota.iva or 0)
            otros_cargos = float(cuota_info.get('otros_cargos') or 0)
            descuento_capital = float(cuota_info.get('descuento_capital') or 0)
            descuento_interes = float(cuota_info.get('descuento_interes') or 0)

            subtotal = capital + interes + otros_cargos - descuento_capital - descuento_interes
            if subtotal < 0:
                subtotal = 0
            total_linea = subtotal + iva

            saldo_anterior = cuota.saldo if cuota.saldo is not None else cuota.total
            aplicado_al_saldo = capital + interes + iva
            if descuento_capital or descuento_interes:
                aplicado_al_saldo += descuento_capital + descuento_interes
            nuevo_saldo = max(0, (saldo_anterior or 0) - aplicado_al_saldo)
            cuota.saldo = nuevo_saldo
            if nuevo_saldo <= 0:
                cuota.estado = 'Pagada'

            numero_recibo = cuota_info.get('numero_recibo') or _generar_numero_recibo()

            cobranza = Cobranza(
                numero_recibo=numero_recibo,
                cuota_id=cuota.id,
                fecha_cobro=fecha_cobro,
                cobrador_id=cobrador_id,
                concepto=cuota_info.get('concepto') or concepto_base,
                importe_cuota=capital,
                iva_cobrado=iva,
                interes_cobrado=interes,
                otros_cargos=otros_cargos,
                descuento_capital=descuento_capital,
                descuento_interes=descuento_interes,
                subtotal=subtotal,
                total_cobrado=total_linea,
                nuevo_saldo=nuevo_saldo
            )

            db.session.add(cobranza)
            recibo_dict = cobranza.to_dict()
            recibos.append(recibo_dict)

            total_cobrado += total_linea
            total_iva += iva
            total_interes += interes

        db.session.commit()

        return jsonify({
            'recibos': recibos,
            'resumen': {
                'cantidad': len(recibos),
                'total_cobrado': total_cobrado,
                'total_iva': total_iva,
                'total_interes': total_interes
            }
        }), 201

    # Compatibilidad hacia atrás (solo lista de IDs)
    cuotas_ids = cuotas_ids or []
    
    for i, cuota_id in enumerate(cuotas_ids):
        cuota = Cuota.query.get(cuota_id)
        if not cuota:
            continue
        
        numero_recibo = f"RCP-{date.today().strftime('%Y%m%d')}-{i+1}"
        cobranza = Cobranza(
            numero_recibo=numero_recibo,
            cuota_id=cuota_id,
            fecha_cobro=fecha_cobro,
            cobrador_id=cobrador_id,
            concepto=concepto_base,
            importe_cuota=cuota.capital,
            iva_cobrado=cuota.iva,
            interes_cobrado=cuota.interes,
            otros_cargos=otros_global
        )
        
        cobranza.subtotal = cuota.capital + cuota.interes + otros_global
        cobranza.total_cobrado = cobranza.subtotal + cuota.iva
        cuota.estado = 'Pagada'
        cuota.saldo = 0
        
        db.session.add(cobranza)
        
        total_cobrado += cobranza.total_cobrado
        total_iva += cobranza.iva_cobrado
        total_interes += cobranza.interes_cobrado
        recibos.append(cobranza.to_dict())
    
    db.session.commit()
    
    return jsonify({
        'recibos': recibos,
        'resumen': {
            'cantidad': len(recibos),
            'total_cobrado': total_cobrado,
            'total_iva': total_iva,
            'total_interes': total_interes
        }
    }), 201

@cobranzas_bp.route('/pago-adelantado', methods=['POST'])
@token_required
def registrar_pago_adelantado(current_user):
    """POST /api/cobranzas/pago-adelantado - Registra un pago adelantado que se descuenta de próximas cuotas"""
    data = request.get_json()
    
    cliente_id = data.get('cliente_id')
    monto_adelantado = data.get('monto_adelantado', 0)
    fecha_cobro = data.get('fecha_cobro', str(date.today()))
    concepto = data.get('concepto') or 'Pago adelantado'
    cobrador_id = data.get('cobrador_id') or current_user.id
    
    if not cliente_id or monto_adelantado <= 0:
        return jsonify({'error': 'Cliente y monto adelantado son requeridos'}), 400
    
    # Convertir fecha
    if isinstance(fecha_cobro, str):
        fecha_cobro = datetime.fromisoformat(fecha_cobro).date()
    
    # Buscar la próxima cuota pendiente del cliente
    proxima_cuota = Cuota.query.join(Venta).filter(
        Venta.cliente_id == cliente_id,
        Cuota.estado.in_(['Pendiente', 'Vencida'])
    ).order_by(Cuota.fecha_vencimiento.asc()).first()
    
    if not proxima_cuota:
        return jsonify({'error': 'No hay cuotas pendientes para este cliente'}), 404
    
    # Generar número de recibo
    numero_recibo = data.get('numero_recibo') or f"ADEL-{date.today().strftime('%Y%m%d')}-{cliente_id}"
    
    # Crear cobranza con el pago adelantado
    cobranza = Cobranza(
        numero_recibo=numero_recibo,
        cuota_id=proxima_cuota.id,
        fecha_cobro=fecha_cobro,
        cobrador_id=cobrador_id,
        concepto=f"{concepto} - Cuota {proxima_cuota.numero_cuota}",
        importe_cuota=0,
        iva_cobrado=0,
        interes_cobrado=0,
        otros_cargos=0,
        descuento_capital=monto_adelantado,  # El monto adelantado se guarda como descuento
        descuento_interes=0,
        subtotal=0,
        total_cobrado=monto_adelantado,
        nuevo_saldo=max(0, proxima_cuota.total - monto_adelantado)
    )
    
    # Actualizar el saldo de la cuota
    proxima_cuota.saldo = cobranza.nuevo_saldo
    
    # Si el pago adelantado cubre toda la cuota, marcarla como pagada
    saldo_restante = monto_adelantado

    if proxima_cuota.total:
        if monto_adelantado >= proxima_cuota.total:
            proxima_cuota.estado = 'Pagada'
        saldo_restante = max(0, monto_adelantado - proxima_cuota.total)

    # Si sobra dinero, aplicar secuencialmente a las siguientes cuotas
    if saldo_restante > 0:
        siguientes_cuotas = Cuota.query.join(Venta).filter(
            Venta.cliente_id == cliente_id,
            Cuota.estado.in_(['Pendiente', 'Vencida']),
            Cuota.id != proxima_cuota.id
        ).order_by(Cuota.fecha_vencimiento.asc()).all()

        for cuota in siguientes_cuotas:
            if saldo_restante <= 0:
                break
            cuota_saldo = cuota.saldo if cuota.saldo is not None else cuota.total
            if cuota_saldo is None:
                continue
            if saldo_restante >= cuota_saldo:
                cuota.saldo = 0
                cuota.estado = 'Pagada'
                saldo_restante -= cuota_saldo
            else:
                cuota.saldo = cuota_saldo - saldo_restante
                saldo_restante = 0
    
    db.session.add(cobranza)
    db.session.commit()
    
    return jsonify({
        'mensaje': 'Pago adelantado registrado exitosamente',
        'cobranza': cobranza.to_dict(),
        'cuota_afectada': proxima_cuota.to_dict(),
        'monto_aplicado': monto_adelantado,
        'nuevo_saldo': cobranza.nuevo_saldo
    }), 201
