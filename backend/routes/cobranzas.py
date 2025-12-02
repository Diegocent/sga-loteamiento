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
    from models import Lote, Manzana, Fraccion
    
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
            
            # Agregar información de ubicación con nombres
            if venta.lote:
                lote = venta.lote
                data['lote_id'] = lote.id
                data['lote_numero'] = lote.numero
                
                if lote.manzana:
                    manzana = lote.manzana
                    data['manzana_numero'] = manzana.numero
                    
                    if manzana.fraccion:
                        fraccion = manzana.fraccion
                        data['fraccion_id'] = fraccion.id
                        data['fraccion_numero'] = fraccion.numero
                        data['fraccion_nombre'] = fraccion.nombre
                        data['ubicacion'] = f"{fraccion.numero} - {fraccion.nombre} | Mz. {manzana.numero} | Lote {lote.numero}"
                    else:
                        data['ubicacion'] = f"Mz. {manzana.numero} | Lote {lote.numero}"
                else:
                    data['ubicacion'] = f"Lote {lote.numero}"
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
    """GET /api/cobranzas/cuotas-vencidas - Obtiene cuotas pendientes y venta activa"""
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
    
    # Obtener la venta activa más reciente del lote (solo la última venta activa)
    venta_activa = Venta.query.filter(
        Venta.lote_id == lote.id,
        Venta.estado.in_(['Vendido', 'Activo'])
    ).order_by(Venta.fecha_creacion.desc(), Venta.id.desc()).first()
    
    if not venta_activa:
        return jsonify({
            'cuotas': [],
            'venta': None,
            'cliente': None
        }), 200
    
    # Obtener TODAS las cuotas pendientes (no solo vencidas) para permitir pagos adelantados
    cuotas = Cuota.query.filter(
        Cuota.venta_id == venta_activa.id,
        Cuota.estado.in_(['Pendiente', 'Vencida'])
    ).order_by(Cuota.numero_cuota.asc()).all()
    
    # Incluir información de la venta y cliente en la respuesta
    venta_dict = venta_activa.to_dict()
    if venta_activa.cliente:
        venta_dict['cliente'] = venta_activa.cliente.to_dict()
    if venta_activa.lote:
        venta_dict['lote'] = venta_activa.lote.to_dict()
    
    return jsonify({
        'cuotas': [c.to_dict() for c in cuotas],
        'venta': venta_dict,
        'cliente': venta_activa.cliente.to_dict() if venta_activa.cliente else None
    }), 200

@cobranzas_bp.route('/cliente/<int:cliente_id>/cuotas', methods=['GET'])
@token_required
def get_cliente_cuotas(current_user, cliente_id):
    """GET /api/cobranzas/cliente/<cliente_id>/cuotas - Obtiene cuotas pendientes de cliente"""
    # Obtener solo las ventas activas más recientes por lote
    # Primero obtener todos los lotes únicos con ventas activas del cliente
    ventas_activas = Venta.query.filter(
        Venta.cliente_id == cliente_id,
        Venta.estado.in_(['Vendido', 'Activo'])
    ).order_by(Venta.lote_id, Venta.fecha_creacion.desc(), Venta.id.desc()).all()
    
    # Agrupar por lote_id y quedarse solo con la más reciente de cada lote
    ventas_por_lote = {}
    for venta in ventas_activas:
        if venta.lote_id not in ventas_por_lote:
            ventas_por_lote[venta.lote_id] = venta
    
    # Obtener cuotas solo de las ventas activas más recientes
    venta_ids = [v.id for v in ventas_por_lote.values()]
    cuotas = Cuota.query.filter(
        Cuota.venta_id.in_(venta_ids),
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
            # Los descuentos NO deben sumar al saldo aplicado, solo restan del total a cobrar
            # El saldo aplicado es solo lo que realmente se está pagando (capital + interes + iva)
            aplicado_al_saldo = capital + interes + iva
            # El nuevo saldo se calcula restando lo aplicado, sin incluir descuentos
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
    
    # Buscar todas las cuotas pendientes del cliente para calcular el nuevo saldo total
    cuotas_pendientes = Cuota.query.join(Venta).filter(
        Venta.cliente_id == cliente_id,
        Cuota.estado.in_(['Pendiente', 'Vencida'])
    ).order_by(Cuota.fecha_vencimiento.asc()).all()
    
    if not cuotas_pendientes:
        return jsonify({'error': 'No hay cuotas pendientes para este cliente'}), 404
    
    # Calcular el nuevo saldo total (suma de todos los totales de cuotas pendientes)
    saldo_total_cuotas = sum(c.total or 0 for c in cuotas_pendientes)
    
    # Validar que el monto adelantado no sea mayor al nuevo saldo total
    if monto_adelantado > saldo_total_cuotas:
        return jsonify({'error': f'El monto adelantado no puede ser mayor al nuevo saldo disponible (${saldo_total_cuotas:,.2f})'}), 400
    
    # Obtener la próxima cuota para aplicar el pago
    proxima_cuota = cuotas_pendientes[0]
    
    # Validar que el monto adelantado no sea mayor al monto de la cuota individual
    saldo_cuota = proxima_cuota.saldo if proxima_cuota.saldo is not None else proxima_cuota.total
    if monto_adelantado > (proxima_cuota.total or 0):
        return jsonify({'error': f'El monto adelantado no puede ser mayor al monto total de la cuota (${proxima_cuota.total:,.2f})'}), 400
    
    # Generar número de recibo
    numero_recibo = data.get('numero_recibo') or f"ADEL-{date.today().strftime('%Y%m%d')}-{cliente_id}"
    
    # Calcular nuevo saldo de la cuota (asegurar que no sea negativo)
    saldo_anterior_cuota = proxima_cuota.saldo if proxima_cuota.saldo is not None else proxima_cuota.total
    nuevo_saldo_cuota = max(0, (saldo_anterior_cuota or 0) - monto_adelantado)
    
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
        nuevo_saldo=nuevo_saldo_cuota
    )
    
    # Actualizar el saldo de la cuota
    proxima_cuota.saldo = nuevo_saldo_cuota
    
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
