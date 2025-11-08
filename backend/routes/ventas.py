from flask import Blueprint, request, jsonify
from models import db, Venta, Cuota, Cliente, Lote, Manzana, Fraccion
from auth import token_required, supervisor_required
from datetime import datetime, timedelta

ventas_bp = Blueprint('ventas', __name__, url_prefix='/api/ventas')

@ventas_bp.route('', methods=['GET'])
@token_required
def get_ventas(current_user):
    """GET /api/ventas - Lista todas las ventas"""
    ventas = Venta.query.all()
    return jsonify([v.to_dict() for v in ventas]), 200

@ventas_bp.route('', methods=['POST'])
@supervisor_required
def create_venta(current_user):
    """POST /api/ventas - Crea nueva venta"""
    data = request.get_json()
    
    venta = Venta(
        numero_venta=data.get('numero_venta'),
        fecha=datetime.fromisoformat(data.get('fecha')).date(),
        lote_id=data.get('lote_id'),
        cliente_id=data.get('cliente_id'),
        vendedor_id=data.get('vendedor_id'),
        precio=data.get('precio'),
        descuento_porcentaje=data.get('descuento_porcentaje', 0),
        iva_porcentaje=data.get('iva_porcentaje', 10),
        forma_pago=data.get('forma_pago', 'Credito'),
        plan_comision_id=data.get('plan_comision_id'),
        comision_porcentaje=data.get('comision_porcentaje'),
        tipo_libreta=data.get('tipo_libreta', 'Individual'),
        cobrar_interes=data.get('cobrar_interes', False),
        porcentaje_interes=data.get('porcentaje_interes', 0),
        iva_interes=data.get('iva_interes', False),
        usuario_registra_id=current_user.id,
        estado=data.get('estado', 'Reserva')
    )
    
    # Calcular precio neto
    descuento = venta.precio * (venta.descuento_porcentaje / 100)
    venta.precio_neto = venta.precio - descuento
    
    # Calcular importe comisión
    if venta.comision_porcentaje:
        venta.importe_comision = venta.precio_neto * (venta.comision_porcentaje / 100)
    
    db.session.add(venta)
    db.session.flush()
    
    # Crear cuotas si están definidas
    cantidad_cuotas = data.get('cantidad_cuotas', 1)
    fecha_inicio = datetime.fromisoformat(data.get('fecha_inicio', data.get('fecha'))).date()
    dia_vencimiento = data.get('dia_vencimiento', 1)
    
    for i in range(1, cantidad_cuotas + 1):
        # Calcular fecha de vencimiento
        mes = fecha_inicio.month + i - 1
        ano = fecha_inicio.year + (mes - 1) // 12
        mes = ((mes - 1) % 12) + 1
        
        try:
            fecha_vence = datetime(ano, mes, dia_vencimiento).date()
        except ValueError:
            fecha_vence = datetime(ano, mes, 28).date()
        
        capital = venta.precio_neto / cantidad_cuotas
        interes = 0
        iva = capital * (venta.iva_porcentaje / 100) if venta.iva_porcentaje else 0
        
        cuota = Cuota(
            venta_id=venta.id,
            numero_cuota=i,
            fecha_vencimiento=fecha_vence,
            capital=capital,
            interes=interes,
            iva=iva,
            total=capital + interes + iva,
            estado='Pendiente',
            saldo=capital + interes + iva
        )
        db.session.add(cuota)
    
    db.session.commit()
    return jsonify(venta.to_dict()), 201

@ventas_bp.route('/<int:id>', methods=['GET'])
@token_required
def get_venta(current_user, id):
    """GET /api/ventas/<id> - Obtiene detalles de venta"""
    venta = Venta.query.get_or_404(id)
    venta_data = venta.to_dict()
    venta_data['cuotas'] = [c.to_dict() for c in venta.cuotas]
    return jsonify(venta_data), 200

@ventas_bp.route('/<int:id>', methods=['PUT'])
@supervisor_required
def update_venta(current_user, id):
    """PUT /api/ventas/<id> - Actualiza venta"""
    venta = Venta.query.get_or_404(id)
    data = request.get_json()
    
    for key, value in data.items():
        if hasattr(venta, key) and key != 'id':
            setattr(venta, key, value)
    
    db.session.commit()
    return jsonify(venta.to_dict()), 200

@ventas_bp.route('/<int:id>', methods=['DELETE'])
@supervisor_required
def delete_venta(current_user, id):
    """DELETE /api/ventas/<id> - Elimina venta"""
    venta = Venta.query.get_or_404(id)
    db.session.delete(venta)
    db.session.commit()
    return '', 204

@ventas_bp.route('/lote/<int:fraccion_id>/<int:manzana>/<int:lote>', methods=['GET'])
@token_required
def get_lote_by_ubicacion(current_user, fraccion_id, manzana, lote):
    """GET /api/ventas/lote/<fraccion_id>/<manzana>/<lote> - Obtiene lote por ubicación"""
    manzana_obj = Manzana.query.filter_by(fraccion_id=fraccion_id, numero=manzana).first()
    if not manzana_obj:
        return jsonify({'error': 'Manzana no encontrada'}), 404
    
    lote_obj = Lote.query.filter_by(manzana_id=manzana_obj.id, numero=lote).first()
    if not lote_obj:
        return jsonify({'error': 'Lote no encontrado'}), 404
    
    return jsonify(lote_obj.to_dict()), 200
