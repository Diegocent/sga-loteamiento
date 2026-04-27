from flask import Blueprint, jsonify
from models import db, Lote, Cliente, Venta, Cobranza, Cuota
from auth import token_required
from utils.permisos import permiso_required
from datetime import datetime, date, timedelta
from sqlalchemy import func, and_
import traceback
import logging

logger = logging.getLogger(__name__)
dashboard_bp = Blueprint('dashboard', __name__, url_prefix='/api/dashboard')

@dashboard_bp.route('/estadisticas', methods=['GET'])
@permiso_required('catalogos', 'listar')  # mismo permiso que Base de Datos para poder ver resumen
def get_estadisticas(current_user):
    """GET /api/dashboard/estadisticas - Obtiene estadísticas para el dashboard"""
    try:
        return _get_estadisticas_impl(current_user)
    except Exception as e:
        logger.exception("GET /estadisticas error")
        return jsonify({'error': str(e), 'detail': traceback.format_exc()}), 500

def _get_estadisticas_impl(current_user):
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
        lote = getattr(venta, 'lote', None)
        cliente = getattr(venta, 'cliente', None)
        f = getattr(venta, 'fecha', None)
        try:
            dias_desde = (date.today() - f).days if f else 0
        except Exception:
            dias_desde = 0
        manzana = getattr(lote, 'manzana', None) if lote else None
        fraccion = getattr(manzana, 'fraccion', None) if manzana else None
        ventas_recientes_data.append({
            'id': venta.id,
            'numero_venta': getattr(venta, 'numero_venta', ''),
            'fraccion': getattr(fraccion, 'nombre', '') if fraccion else '',
            'manzana': getattr(manzana, 'numero', '') if manzana else '',
            'lote': getattr(lote, 'numero', '') if lote else '',
            'cliente_nombre': f"{getattr(cliente, 'nombre', '')} {getattr(cliente, 'apellido', '')}".strip() if cliente else '',
            'precio': getattr(venta, 'precio_neto', None) or getattr(venta, 'precio', 0) or 0,
            'dias_desde': dias_desde
        })
    
    # Cuotas "vencidas" solo por criterio de fecha: Pendiente + vencimiento < hoy. Solo lectura (no se altera estado en BD).
    hoy = date.today()
    cuotas_vencidas = (
        Cuota.query.join(Venta, Cuota.venta_id == Venta.id)
        .filter(
            Venta.estado == 'Vendido',
            Cuota.estado == 'Pendiente',
            Cuota.fecha_vencimiento < hoy,
        )
        .order_by(Cuota.fecha_vencimiento.desc())
        .limit(5)
        .all()
    )

    cuotas_vencidas_data = []
    for cuota in cuotas_vencidas:
        venta = getattr(cuota, 'venta', None)
        cliente = getattr(venta, 'cliente', None) if venta else None
        fv = getattr(cuota, 'fecha_vencimiento', None)
        try:
            dias_vencida = (hoy - fv).days if fv else 0
        except Exception:
            dias_vencida = 0
        saldo = getattr(cuota, 'saldo', None)
        total = getattr(cuota, 'total', None) or 0
        monto_pendiente = float(saldo) if saldo is not None else float(total)
        cuotas_vencidas_data.append({
            'id': cuota.id,
            'cliente_nombre': f"{getattr(cliente, 'nombre', '')} {getattr(cliente, 'apellido', '')}".strip() if cliente else '',
            'numero_cuota': getattr(cuota, 'numero_cuota', 0),
            'monto': monto_pendiente,
            'dias_vencida': dias_vencida,
            'fecha_vencimiento': fv.isoformat() if fv else None,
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

