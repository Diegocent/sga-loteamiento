from flask import Blueprint, jsonify
from models import db, Lote, Cliente, Venta, Cobranza, Cuota
from auth import token_required
from utils.permisos import permiso_required
from datetime import datetime, date, timedelta
from sqlalchemy import func, and_

dashboard_bp = Blueprint('dashboard', __name__, url_prefix='/api/dashboard')

@dashboard_bp.route('/estadisticas', methods=['GET'])
@permiso_required('dashboard', 'listar')
def get_estadisticas(current_user):
    """GET /api/dashboard/estadisticas - Obtiene estadísticas para el dashboard"""
    
    # Total de lotes
    total_lotes = Lote.query.count()
    
    # Lotes vendidos este mes
    inicio_mes = date.today().replace(day=1)
    lotes_vendidos_mes = Lote.query.join(Venta).filter(
        Venta.estado == 'Vendido',
        Venta.fecha >= inicio_mes
    ).count()
    
    # Clientes activos (con ventas activas)
    clientes_activos = Cliente.query.join(Venta).filter(
        Venta.estado == 'Vendido'
    ).distinct().count()
    
    # Clientes activos mes anterior
    inicio_mes_anterior = (inicio_mes - timedelta(days=32)).replace(day=1)
    fin_mes_anterior = inicio_mes - timedelta(days=1)
    clientes_activos_mes_anterior = Cliente.query.join(Venta).filter(
        Venta.estado == 'Vendido',
        Venta.fecha >= inicio_mes_anterior,
        Venta.fecha <= fin_mes_anterior
    ).distinct().count()
    
    # Ventas del mes actual
    ventas_mes = Venta.query.filter(
        Venta.estado == 'Vendido',
        Venta.fecha >= inicio_mes
    ).all()
    total_ventas_mes = sum(v.precio_neto or v.precio or 0 for v in ventas_mes)
    
    # Ventas del mes anterior
    ventas_mes_anterior = Venta.query.filter(
        Venta.estado == 'Vendido',
        Venta.fecha >= inicio_mes_anterior,
        Venta.fecha <= fin_mes_anterior
    ).all()
    total_ventas_mes_anterior = sum(v.precio_neto or v.precio or 0 for v in ventas_mes_anterior)
    
    # Cobranzas del mes
    cobranzas_mes = Cobranza.query.filter(
        Cobranza.fecha_cobro >= inicio_mes
    ).all()
    total_cobranzas_mes = sum(c.total_cobrado or 0 for c in cobranzas_mes)
    
    # Calcular efectividad (cobranzas vs cuotas que deberían haberse pagado)
    cuotas_vencidas_mes = Cuota.query.filter(
        Cuota.fecha_vencimiento >= inicio_mes,
        Cuota.fecha_vencimiento <= date.today()
    ).all()
    total_esperado = sum(c.total or 0 for c in cuotas_vencidas_mes)
    efectividad = (total_cobranzas_mes / total_esperado * 100) if total_esperado > 0 else 0
    
    # Ventas recientes (últimas 5)
    ventas_recientes = Venta.query.filter(
        Venta.estado == 'Vendido'
    ).order_by(Venta.fecha.desc()).limit(5).all()
    
    ventas_recientes_data = []
    for venta in ventas_recientes:
        lote = venta.lote
        cliente = venta.cliente
        dias_desde = (date.today() - venta.fecha).days if venta.fecha else 0
        
        ventas_recientes_data.append({
            'id': venta.id,
            'numero_venta': venta.numero_venta,
            'fraccion': lote.manzana.fraccion.nombre if lote and lote.manzana and lote.manzana.fraccion else '',
            'manzana': lote.manzana.numero if lote and lote.manzana else '',
            'lote': lote.numero if lote else '',
            'cliente_nombre': f"{cliente.nombre} {cliente.apellido}" if cliente else '',
            'precio': venta.precio_neto or venta.precio or 0,
            'dias_desde': dias_desde
        })
    
    # Cuotas vencidas (últimas 5)
    cuotas_vencidas = Cuota.query.filter(
        Cuota.fecha_vencimiento < date.today(),
        Cuota.estado.in_(['Pendiente', 'Vencida'])
    ).order_by(Cuota.fecha_vencimiento.asc()).limit(5).all()
    
    cuotas_vencidas_data = []
    for cuota in cuotas_vencidas:
        venta = cuota.venta
        cliente = venta.cliente if venta else None
        dias_vencida = (date.today() - cuota.fecha_vencimiento).days if cuota.fecha_vencimiento else 0
        
        cuotas_vencidas_data.append({
            'id': cuota.id,
            'cliente_nombre': f"{cliente.nombre} {cliente.apellido}" if cliente else '',
            'numero_cuota': cuota.numero_cuota,
            'monto': cuota.total or 0,
            'dias_vencida': dias_vencida
        })
    
    # Calcular porcentajes de cambio
    cambio_clientes = 0
    if clientes_activos_mes_anterior > 0:
        cambio_clientes = ((clientes_activos - clientes_activos_mes_anterior) / clientes_activos_mes_anterior) * 100
    
    cambio_ventas = 0
    if total_ventas_mes_anterior > 0:
        cambio_ventas = ((total_ventas_mes - total_ventas_mes_anterior) / total_ventas_mes_anterior) * 100
    
    return jsonify({
        'total_lotes': total_lotes,
        'lotes_vendidos_mes': lotes_vendidos_mes,
        'clientes_activos': clientes_activos,
        'cambio_clientes': round(cambio_clientes, 1),
        'ventas_mes': total_ventas_mes,
        'cambio_ventas': round(cambio_ventas, 1),
        'cobranzas_mes': total_cobranzas_mes,
        'efectividad': round(efectividad, 1),
        'ventas_recientes': ventas_recientes_data,
        'cuotas_vencidas': cuotas_vencidas_data
    }), 200

