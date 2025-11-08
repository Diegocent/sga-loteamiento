from flask import Blueprint, request, jsonify
from models import db, Cobranza, Venta, Cliente, CierreCaja, Cuota, Vendedor
from auth import token_required
from datetime import datetime, date, timedelta

reportes_bp = Blueprint('reportes', __name__, url_prefix='/api/reportes')

@reportes_bp.route('/estado-cuenta', methods=['GET'])
@token_required
def estado_cuenta(current_user):
    """GET /api/reportes/estado-cuenta - Genera reporte de estado de cuenta"""
    cliente_id = request.args.get('cliente_id', type=int)
    
    if not cliente_id:
        return jsonify({'error': 'Cliente requerido'}), 400
    
    cliente = Cliente.query.get_or_404(cliente_id)
    ventas = Venta.query.filter_by(cliente_id=cliente_id).all()
    
    total_adeudado = 0
    cuotas_pendientes = []
    
    for venta in ventas:
        for cuota in venta.cuotas:
            if cuota.estado != 'Pagada':
                cuotas_pendientes.append({
                    'numero_cuota': cuota.numero_cuota,
                    'fecha_vencimiento': cuota.fecha_vencimiento.isoformat(),
                    'capital': cuota.capital,
                    'interes': cuota.interes,
                    'iva': cuota.iva,
                    'total': cuota.total,
                    'estado': cuota.estado
                })
                total_adeudado += cuota.total
    
    return jsonify({
        'cliente': cliente.to_dict(),
        'cuotas_pendientes': cuotas_pendientes,
        'total_adeudado': total_adeudado,
        'fecha_reporte': date.today().isoformat()
    }), 200

@reportes_bp.route('/clientes-atrasados', methods=['GET'])
@token_required
def clientes_atrasados(current_user):
    """GET /api/reportes/clientes-atrasados - Lista clientes con cuotas vencidas"""
    hoy = date.today()
    
    cuotas_vencidas = Cuota.query.filter(
        Cuota.fecha_vencimiento < hoy,
        Cuota.estado.in_(['Pendiente', 'Vencida'])
    ).all()
    
    clientes_dict = {}
    for cuota in cuotas_vencidas:
        venta = cuota.venta
        cliente = venta.cliente
        
        if cliente.id not in clientes_dict:
            clientes_dict[cliente.id] = {
                'cliente': cliente.to_dict(),
                'cuotas_vencidas': [],
                'total_vencido': 0,
                'dias_atraso': 0
            }
        
        dias_atraso = (hoy - cuota.fecha_vencimiento).days
        clientes_dict[cliente.id]['cuotas_vencidas'].append({
            'numero_cuota': cuota.numero_cuota,
            'fecha_vencimiento': cuota.fecha_vencimiento.isoformat(),
            'dias_atraso': dias_atraso,
            'total': cuota.total
        })
        clientes_dict[cliente.id]['total_vencido'] += cuota.total
        clientes_dict[cliente.id]['dias_atraso'] = max(clientes_dict[cliente.id]['dias_atraso'], dias_atraso)
    
    return jsonify(list(clientes_dict.values())), 200

@reportes_bp.route('/comision-vendedores', methods=['GET'])
@token_required
def comision_vendedores(current_user):
    """GET /api/reportes/comision-vendedores - Reporte de comisiones"""
    vendedores = Vendedor.query.all()
    
    resultado = []
    for vendedor in vendedores:
        ventas = Venta.query.filter_by(vendedor_id=vendedor.id).all()
        
        total_ventas = 0
        total_comision = 0
        
        for venta in ventas:
            total_ventas += venta.precio_neto or 0
            total_comision += venta.importe_comision or 0
        
        resultado.append({
            'vendedor': vendedor.to_dict(),
            'total_ventas': total_ventas,
            'total_comision': total_comision,
            'cantidad_ventas': len(ventas)
        })
    
    return jsonify(resultado), 200

@reportes_bp.route('/planilla-caja', methods=['GET'])
@token_required
def planilla_caja(current_user):
    """GET /api/reportes/planilla-caja - Planilla de caja del día"""
    fecha = request.args.get('fecha', str(date.today()))
    fecha_obj = datetime.fromisoformat(fecha).date()
    
    cobranzas = Cobranza.query.filter(
        Cobranza.fecha_cobro == fecha_obj
    ).all()
    
    total_cobrado = sum(c.total_cobrado for c in cobranzas)
    total_iva = sum(c.iva_cobrado for c in cobranzas)
    total_interes = sum(c.interes_cobrado for c in cobranzas)
    
    return jsonify({
        'fecha': fecha_obj.isoformat(),
        'cobranzas': [c.to_dict() for c in cobranzas],
        'resumen': {
            'cantidad_recibos': len(cobranzas),
            'total_cobrado': total_cobrado,
            'total_iva': total_iva,
            'total_interes': total_interes
        }
    }), 200
