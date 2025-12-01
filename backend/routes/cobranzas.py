from flask import Blueprint, request, jsonify
from models import db, Cobranza, Cuota, Venta, Cliente, CierreCaja
from auth import token_required, supervisor_required
from datetime import datetime, date

cobranzas_bp = Blueprint('cobranzas', __name__, url_prefix='/api/cobranzas')

@cobranzas_bp.route('', methods=['GET'])
@token_required
def get_cobranzas(current_user):
    """GET /api/cobranzas - Lista todas las cobranzas"""
    cobranzas = Cobranza.query.order_by(Cobranza.fecha_creacion.desc()).all()
    return jsonify([c.to_dict() for c in cobranzas]), 200

@cobranzas_bp.route('', methods=['POST'])
@token_required
def create_cobranza(current_user):
    """POST /api/cobranzas - Registra nueva cobranza"""
    data = request.get_json()
    
    cobranza = Cobranza(
        numero_recibo=data.get('numero_recibo'),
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
        Cuota.estado.in_(['Pendiente', 'Vencida'])
    ).all()
    
    return jsonify([c.to_dict() for c in cuotas]), 200

@cobranzas_bp.route('/registrar-multiple', methods=['POST'])
@token_required
def registrar_cobranzas_multiples(current_user):
    """POST /api/cobranzas/registrar-multiple - Registra múltiples cuotas"""
    data = request.get_json()
    cuotas_ids = data.get('cuotas_ids', [])
    
    total_cobrado = 0
    total_iva = 0
    total_interes = 0
    recibos = []
    
    for i, cuota_id in enumerate(cuotas_ids):
        cuota = Cuota.query.get(cuota_id)
        if not cuota:
            continue
        
        cobranza = Cobranza(
            numero_recibo=f"RCP-{date.today().strftime('%Y%m%d')}-{i+1}",
            cuota_id=cuota_id,
            fecha_cobro=date.today(),
            cobrador_id=current_user.id,
            importe_cuota=cuota.capital,
            iva_cobrado=cuota.iva,
            interes_cobrado=cuota.interes
        )
        
        cobranza.subtotal = cuota.capital + cuota.interes
        cobranza.total_cobrado = cobranza.subtotal + cuota.iva
        cuota.estado = 'Pagada'
        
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
    numero_recibo = f"ADEL-{date.today().strftime('%Y%m%d')}-{cliente_id}"
    
    # Crear cobranza con el pago adelantado
    cobranza = Cobranza(
        numero_recibo=numero_recibo,
        cuota_id=proxima_cuota.id,
        fecha_cobro=fecha_cobro,
        cobrador_id=current_user.id,
        concepto=f"Pago Adelantado - Cuota {proxima_cuota.numero_cuota}",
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
    if monto_adelantado >= proxima_cuota.total:
        proxima_cuota.estado = 'Pagada'
        
        # Si sobra dinero, aplicar a la siguiente cuota
        monto_restante = monto_adelantado - proxima_cuota.total
        if monto_restante > 0:
            siguiente_cuota = Cuota.query.join(Venta).filter(
                Venta.cliente_id == cliente_id,
                Cuota.estado.in_(['Pendiente', 'Vencida']),
                Cuota.id != proxima_cuota.id
            ).order_by(Cuota.fecha_vencimiento.asc()).first()
            
            if siguiente_cuota:
                siguiente_cuota.saldo = max(0, siguiente_cuota.total - monto_restante)
                if monto_restante >= siguiente_cuota.total:
                    siguiente_cuota.estado = 'Pagada'
    
    db.session.add(cobranza)
    db.session.commit()
    
    return jsonify({
        'mensaje': 'Pago adelantado registrado exitosamente',
        'cobranza': cobranza.to_dict(),
        'cuota_afectada': proxima_cuota.to_dict(),
        'monto_aplicado': monto_adelantado,
        'nuevo_saldo': cobranza.nuevo_saldo
    }), 201
