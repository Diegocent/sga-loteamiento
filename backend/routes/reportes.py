from flask import Blueprint, request, jsonify
from models import db, Cobranza, Venta, Cliente, CierreCaja, Cuota, Vendedor, Lote, Fraccion, Manzana, HistorialVenta
from auth import token_required
from utils.permisos import permiso_required
from utils.iva_cuotas import (
    iva_interes_moratorio,
    iva_linea_70_30_int_guaranies,
    normalizar_capital_iva_subtotal,
)
from utils.mora import meses_atraso_calendario
from datetime import datetime, date, timedelta
from sqlalchemy import func, and_, or_
import re
import logging

# Configurar logging para reportes
logging.basicConfig(
    level=logging.INFO,
    format='[%(asctime)s] [%(levelname)s] [REPORTES] %(message)s',
    datefmt='%Y-%m-%d %H:%M:%S'
)
logger = logging.getLogger(__name__)


def _totales_cuotas_atrasadas_venta(venta, cuotas_atrasadas, fecha_corte_mora):
    """Capital e IVA base normalizados (mismo criterio que plan de pagos) + mora hasta fecha_corte_mora."""
    iva_pct = int(round(float(getattr(venta, 'iva_porcentaje', None) or 5)))
    importe_cuotas = 0.0
    iva_cuotas = 0.0
    intereses = 0.0
    if venta.cobrar_interes and venta.porcentaje_interes is not None:
        porcentaje_interes = float(venta.porcentaje_interes or 0)
    else:
        porcentaje_interes = 0.0
    for c in cuotas_atrasadas:
        cap, iva_b = normalizar_capital_iva_subtotal(c.capital, c.iva, iva_pct)
        importe_cuotas += cap
        iva_cuotas += iva_b
        if (
            porcentaje_interes > 0
            and c.fecha_vencimiento
            and fecha_corte_mora
            and c.fecha_vencimiento < fecha_corte_mora
        ):
            meses = meses_atraso_calendario(fecha_corte_mora, c.fecha_vencimiento)
            intereses += (cap + iva_b) * (porcentaje_interes / 100) * meses
    iva_intereses = (
        iva_interes_moratorio(intereses)
        if getattr(venta, 'iva_interes', True) and intereses > 0
        else 0.0
    )
    total_deuda = importe_cuotas + iva_cuotas + intereses + iva_intereses
    return importe_cuotas, iva_cuotas, intereses, iva_intereses, total_deuda


def _importe_cuota_vencimiento_cuadro(cuota, venta, fecha_corte_mora):
    """Fila cuota para consulta-vencimientos / presupuesto; mora si vencimiento < fecha_corte_mora."""
    if cuota.estado == 'Pagada':
        return (
            float(cuota.capital or 0),
            float(cuota.iva or 0),
            float(cuota.interes or 0),
            float(cuota.total or 0),
        )
    iva_pct = int(round(float(getattr(venta, 'iva_porcentaje', None) or 5)))
    cap, iva_b = normalizar_capital_iva_subtotal(cuota.capital, cuota.iva, iva_pct)
    cap = float(cap)
    iva_b = float(iva_b)
    interes = 0.0
    iva = iva_b
    if (
        getattr(venta, 'cobrar_interes', True)
        and cuota.estado in ('Pendiente', 'Vencida')
        and cuota.fecha_vencimiento
        and fecha_corte_mora
        and cuota.fecha_vencimiento < fecha_corte_mora
        and venta.porcentaje_interes is not None
    ):
        pct = float(venta.porcentaje_interes or 0)
        if pct > 0:
            base = cap + iva_b
            meses = meses_atraso_calendario(fecha_corte_mora, cuota.fecha_vencimiento)
            interes = base * (pct / 100) * meses
            if getattr(venta, 'iva_interes', True):
                iva = iva_b + iva_interes_moratorio(interes)
            else:
                iva = iva_b
    total = cap + iva + interes
    return cap, iva, interes, total


reportes_bp = Blueprint('reportes', __name__, url_prefix='/api/reportes')

def _formatear_mes_espanol(fecha):
    """Formatea una fecha al formato mes/año en español (ej: sep/2025)"""
    meses_espanol = {
        1: 'ene', 2: 'feb', 3: 'mar', 4: 'abr', 5: 'may', 6: 'jun',
        7: 'jul', 8: 'ago', 9: 'sep', 10: 'oct', 11: 'nov', 12: 'dic'
    }
    if fecha:
        mes = meses_espanol.get(fecha.month, '')
        return f"{mes}/{fecha.year}"
    return ''

@reportes_bp.route('/estado-cuenta', methods=['GET'])
@permiso_required('reportes', 'listar')
def estado_cuenta(current_user):
    """GET /api/reportes/estado-cuenta - Genera reporte de estado de cuenta"""
    logger.info(f'[ESTADO-CUENTA] Solicitud recibida - Usuario: {current_user.nombre}')
    
    cliente_id = request.args.get('cliente_id', type=int)
    venta_id = request.args.get('venta_id', type=int)
    incluir = request.args.get('incluir', 'todas')  # todas, pendientes, pagadas
    
    logger.debug(f'[ESTADO-CUENTA] Parámetros: cliente_id={cliente_id}, venta_id={venta_id}, incluir={incluir}')
    
    if not cliente_id:
        logger.warning(f'[ESTADO-CUENTA] Cliente requerido no proporcionado')
        return jsonify({'error': 'Cliente requerido'}), 400
    
    cliente = Cliente.query.get_or_404(cliente_id)
    
    # Filtrar ventas
    query = Venta.query.filter_by(cliente_id=cliente_id, estado='Vendido')
    if venta_id:
        query = query.filter_by(id=venta_id)
    else:
        # Si no se especifica venta_id, tomar solo la venta más reciente para evitar confusión
        query = query.order_by(Venta.fecha.desc(), Venta.id.desc()).limit(1)
    ventas = query.all()
    
    if not ventas:
        return jsonify({'error': 'No se encontraron ventas para este cliente'}), 404
    
    from routes.cobranzas import _build_lista_estado_cuenta_completo

    def _parse_fecha(value):
        if not value:
            return None
        if isinstance(value, (date, datetime)):
            return value.date() if isinstance(value, datetime) else value
        try:
            return datetime.fromisoformat(str(value).split('T')[0]).date()
        except Exception:
            return None

    def _fmt_fecha(value):
        f = _parse_fecha(value)
        return f.strftime('%d/%m/%Y') if f else None

    total_pagado = 0.0
    total_adeudado = 0.0
    cuotas_data = []

    for venta in ventas:
        plan = _build_lista_estado_cuenta_completo(venta)
        for item in plan:
            estado = item.get('estado') or ('Pagada' if item.get('fecha_pago') else 'Pendiente')
            total = float(item.get('total') or 0)
            saldo_val = item.get('saldo')
            saldo = float(saldo_val if saldo_val is not None else (0 if estado == 'Pagada' else total))

            if estado == 'Pagada':
                total_pagado += total
            else:
                total_adeudado += saldo if saldo > 0 else total

            if incluir == 'pendientes' and estado == 'Pagada':
                continue
            if incluir == 'pagadas' and estado != 'Pagada':
                continue

            numero = item.get('numero_cuota')
            if item.get('es_entrega'):
                numero = 'Entrega'

            fecha_vto = _parse_fecha(item.get('fecha_vencimiento'))
            mes = _formatear_mes_espanol(fecha_vto) if fecha_vto else ''

            cuotas_data.append({
                'numero': numero,
                'mes': mes,
                'importe': float(item.get('capital') or 0),
                'interes': float(item.get('interes') or 0),
                'iva': float(item.get('iva') or 0),
                'total': total,
                'fechaPago': _fmt_fecha(item.get('fecha_pago')),
                'saldo': saldo,
                'estado': estado
            })

    def _orden_fila_estado_cuenta(row):
        numero = row.get('numero')
        numero_str = str(numero or '')
        if numero_str.lower() == 'entrega':
            return (0, 0, '')
        if numero_str.lower().startswith('refuerzo'):
            match = re.search(r'(\d+)', numero_str)
            n_ref = int(match.group(1)) if match else 9999
            return (2, n_ref, numero_str)
        try:
            n_cuota = int(numero)
            return (1, n_cuota, numero_str)
        except Exception:
            return (1, 9999, numero_str)

    cuotas_data.sort(key=_orden_fila_estado_cuenta)
    
    logger.info(f'[ESTADO-CUENTA] Reporte generado exitosamente - Cuotas: {len(cuotas_data)}, Total adeudado: {total_adeudado}, Total pagado: {total_pagado}')
    
    return jsonify({
        'cliente': {
            'nombre': f"{cliente.nombre} {cliente.apellido}"
        },
        'numeroVenta': ventas[0].numero_venta if ventas else '',
        'cuenta': ventas[0].numero_venta if ventas else '',
        'manzana': str(ventas[0].lote.manzana.numero) if ventas and ventas[0].lote and ventas[0].lote.manzana else '',
        'lote': str(ventas[0].lote.numero) if ventas and ventas[0].lote else '',
        'cuotas': cuotas_data,
        'total_adeudado': total_adeudado,
        'total_pagado': total_pagado,
        'fecha_reporte': date.today().isoformat()
    }), 200

@reportes_bp.route('/clientes-atrasados', methods=['GET'])
@permiso_required('reportes', 'listar')
def clientes_atrasados(current_user):
    """GET /api/reportes/clientes-atrasados - Lista clientes con cuotas vencidas"""
    hoy = date.today()
    fecha_corte = request.args.get('fecha_corte', str(hoy))
    fraccion_id = request.args.get('fraccion_id', type=int)
    incluir_telefono = request.args.get('incluir_telefono', 'true') == 'true'
    incluir_direccion = request.args.get('incluir_direccion', 'true') == 'true'
    
    try:
        fecha_corte_obj = datetime.fromisoformat(fecha_corte).date()
    except:
        fecha_corte_obj = hoy
    
    # Filtrar cuotas vencidas
    query = Cuota.query.join(Venta).join(Cliente).filter(
        Cuota.fecha_vencimiento < fecha_corte_obj,
        Cuota.estado.in_(['Pendiente', 'Vencida']),
        Venta.estado == 'Vendido'
    )
    
    if fraccion_id:
        query = query.join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    
    cuotas_vencidas = query.all()
    
    clientes_data = []
    clientes_dict = {}
    
    for cuota in cuotas_vencidas:
        venta = cuota.venta
        cliente = venta.cliente
        lote = venta.lote
        clave = (cliente.id, venta.id)

        if clave not in clientes_dict:
            # Obtener última cuota pagada
            ult_cuota_pagada = Cuota.query.join(Cobranza, Cuota.id == Cobranza.cuota_id).filter(
                Cuota.venta_id == venta.id,
                Cuota.estado == 'Pagada'
            ).order_by(Cuota.numero_cuota.desc()).first()
            
            # Obtener fecha de último pago
            fec_ult_pago = ''
            if ult_cuota_pagada:
                cobranza_ult = Cobranza.query.filter_by(cuota_id=ult_cuota_pagada.id).first()
                if cobranza_ult:
                    fec_ult_pago = cobranza_ult.fecha_cobro.strftime('%d/%m/%Y')
            
            # Obtener última cuota atrasada
            ult_cuota_atrasada = Cuota.query.filter(
                Cuota.venta_id == venta.id,
                Cuota.fecha_vencimiento < fecha_corte_obj,
                Cuota.estado.in_(['Pendiente', 'Vencida'])
            ).order_by(Cuota.numero_cuota.asc()).first()
            
            # Calcular totales
            cuotas_atrasadas = Cuota.query.filter(
                Cuota.venta_id == venta.id,
                Cuota.fecha_vencimiento < fecha_corte_obj,
                Cuota.estado.in_(['Pendiente', 'Vencida'])
            ).all()

            importe_cuotas, iva_cuotas, intereses, iva_intereses, total_deuda = _totales_cuotas_atrasadas_venta(
                venta, cuotas_atrasadas, fecha_corte_obj
            )

            clientes_dict[clave] = {
                'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
                'lote': str(lote.numero) if lote else '',
                'cliente': f"{cliente.nombre} {cliente.apellido}",
                'direccion': cliente.direccion_particular if incluir_direccion else '',
                'telefono': cliente.telefono_particular if incluir_telefono else '',
                'vtoUltPago': ult_cuota_pagada.fecha_vencimiento.strftime('%d/%m/%Y') if ult_cuota_pagada else '',
                'fecUltPago': fec_ult_pago,
                'ultPagada': str(ult_cuota_pagada.numero_cuota) if ult_cuota_pagada else '',
                'ultAtras': str(ult_cuota_atrasada.numero_cuota) if ult_cuota_atrasada else '',
                'atraso': (fecha_corte_obj - ult_cuota_atrasada.fecha_vencimiento).days if ult_cuota_atrasada else 0,
                'importeCuotas': importe_cuotas + iva_cuotas,
                'intereses': intereses + iva_intereses,
                'totalDeuda': total_deuda,
                'observacion': ''
            }

        # Actualizar días de atraso máximo
        dias_atraso = (fecha_corte_obj - cuota.fecha_vencimiento).days
        if dias_atraso > clientes_dict[clave]['atraso']:
            clientes_dict[clave]['atraso'] = dias_atraso

    return jsonify(list(clientes_dict.values())), 200

@reportes_bp.route('/comision-vendedores', methods=['GET'])
@permiso_required('reportes', 'listar')
def comision_vendedores(current_user):
    """GET /api/reportes/comision-vendedores - Reporte de comisiones"""
    import logging
    logger = logging.getLogger(__name__)
    
    fecha_desde = request.args.get('fecha_desde', type=str)
    fecha_hasta = request.args.get('fecha_hasta', type=str)
    
    vendedores = Vendedor.query.filter_by(activo=True).all()
    
    comisiones_data = []
    total_general = 0
    
    for vendedor in vendedores:
        query = Venta.query.filter_by(vendedor_id=vendedor.id, estado='Vendido')
        
        if fecha_desde:
            try:
                desde = datetime.fromisoformat(fecha_desde).date()
                query = query.filter(Venta.fecha >= desde)
            except:
                pass
        
        if fecha_hasta:
            try:
                hasta = datetime.fromisoformat(fecha_hasta).date()
                query = query.filter(Venta.fecha <= hasta)
            except:
                pass
        
        ventas = query.all()
        
        ventas_data = []
        total_vendedor = 0
        total_comision_venta = 0  # Comisión total por venta
        total_comision_cuotas = 0  # Comisión por cuotas pagadas
        # Agrupar comisiones por fracción
        fracciones_dict = {}  # {fraccion_id: total_comision}
        
        for venta in ventas:
            lote = venta.lote
            fraccion_nombre = ''
            if lote and lote.manzana and lote.manzana.fraccion:
                fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)
            
            # Punto 14: Separar comisiones por venta y comisiones de vendedor
            # Comisión por venta: importe_comision de la venta (comisión total)
            comision_venta = venta.importe_comision or 0
            total_comision_venta += comision_venta
            
            # Obtener cuotas pagadas para calcular comisiones de vendedor
            cuotas_pagadas = Cuota.query.join(Cobranza, Cuota.id == Cobranza.cuota_id).filter(
                Cuota.venta_id == venta.id,
                Cuota.estado == 'Pagada'
            ).all()
            
            # Obtener cuotas_comision de la fracción si existe
            cuotas_comision_fraccion = None
            if lote and lote.manzana and lote.manzana.fraccion:
                fraccion_obj = lote.manzana.fraccion
                cuotas_comision_fraccion = fraccion_obj.cuotas_comision
            
            # Función para verificar si un número de cuota está en el rango
            def cuota_en_rango(numero_cuota, rangos_str):
                if not rangos_str or not rangos_str.strip():
                    return True  # Si no hay restricción, todas las cuotas aplican
                
                try:
                    # Soportar múltiples formatos:
                    # Formato 1: "1-2-3" (cuotas individuales separadas por guión)
                    # Formato 2: "1,2,3" (cuotas individuales separadas por coma)
                    # Formato 3: "1-3" (rango de cuotas del 1 al 3)
                    # Formato 4: "1,2,5-8,10" (mixto con comas)
                    
                    cuotas_permitidas = set()
                    
                    # Detectar si es formato de guiones múltiples (cuotas individuales)
                    # Contar guiones: si hay más de 1 guión, son cuotas individuales
                    if rangos_str.count('-') > 1 and ',' not in rangos_str:
                        # Formato "1-2-3" - cuotas individuales separadas por guión
                        partes = rangos_str.split('-')
                        for parte in partes:
                            parte = parte.strip()
                            if parte:
                                cuotas_permitidas.add(int(parte))
                    elif ',' in rangos_str:
                        # Formato con comas: "1,2,3" o "1-3,5-8"
                        partes = rangos_str.split(',')
                        for parte in partes:
                            parte = parte.strip()
                            if '-' in parte:
                                # Es un rango
                                inicio, fin = parte.split('-')
                                for i in range(int(inicio.strip()), int(fin.strip()) + 1):
                                    cuotas_permitidas.add(i)
                            else:
                                # Es un número individual
                                cuotas_permitidas.add(int(parte))
                    elif '-' in rangos_str:
                        # Formato "1-3" - un solo rango
                        inicio, fin = rangos_str.split('-')
                        for i in range(int(inicio.strip()), int(fin.strip()) + 1):
                            cuotas_permitidas.add(i)
                    else:
                        # Un solo número
                        cuotas_permitidas.add(int(rangos_str.strip()))
                    
                    return numero_cuota in cuotas_permitidas
                except:
                    # Si hay error al parsear, aplicar a todas las cuotas
                    return True
            
            # Comisión de vendedor: calculada sobre cuotas pagadas
            comision_cuotas_venta = 0
            for cuota in cuotas_pagadas:
                # Verificar si esta cuota está en el rango de comisiones de la fracción
                if not cuota_en_rango(cuota.numero_cuota, cuotas_comision_fraccion):
                    continue  # Saltar esta cuota si no está en el rango
                
                cobranza = Cobranza.query.filter_by(cuota_id=cuota.id).first()
                if cobranza:
                    # Calcular comisión sobre esta cuota
                    comision_cuota = 0
                    if venta.comision_porcentaje:
                        comision_cuota = (cuota.capital or 0) * (venta.comision_porcentaje / 100)
                    
                    ventas_data.append({
                        'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
                        'lote': str(lote.numero) if lote else '',
                        'cliente': f"{venta.cliente.nombre} {venta.cliente.apellido}" if venta.cliente else '',
                        'cuota': cuota.numero_cuota,
                        'porcentaje': venta.comision_porcentaje or 0,
                        'importe': cuota.capital or 0,
                        'fechaPago': cobranza.fecha_cobro.strftime('%d/%m/%Y'),
                        'comision': comision_cuota,
                        'comisionVenta': comision_venta,  # Comisión total por venta
                        'comisionCuotas': comision_cuota,  # Comisión por esta cuota
                        'fraccion_id': lote.manzana.fraccion.id if lote and lote.manzana and lote.manzana.fraccion else None
                    })
                    comision_cuotas_venta += comision_cuota
                    total_comision_cuotas += comision_cuota
                    
                    # Acumular comisión por fracción
                    if lote and lote.manzana and lote.manzana.fraccion:
                        fraccion_id = lote.manzana.fraccion.id
                        if fraccion_id not in fracciones_dict:
                            fracciones_dict[fraccion_id] = 0
                        fracciones_dict[fraccion_id] += comision_cuota
            
            # Incluir entrega, refuerzo y contado en la base de comisión del vendedor (en período si se filtra por fechas)
            query_extra = Cobranza.query.filter(
                Cobranza.venta_id == venta.id,
                Cobranza.tipo_cobranza.in_(['entrega', 'refuerzo', 'contado']),
                Cobranza.anulado == False
            )
            if fecha_desde:
                try:
                    query_extra = query_extra.filter(Cobranza.fecha_cobro >= datetime.fromisoformat(fecha_desde).date())
                except Exception:
                    pass
            if fecha_hasta:
                try:
                    query_extra = query_extra.filter(Cobranza.fecha_cobro <= datetime.fromisoformat(fecha_hasta).date())
                except Exception:
                    pass
            cobranzas_extra = query_extra.all()
            for cobranza in cobranzas_extra:
                importe_extra = (cobranza.importe_cuota or 0) + (cobranza.iva_cobrado or 0)
                if importe_extra <= 0:
                    importe_extra = cobranza.total_cobrado or 0
                comision_extra = importe_extra * (venta.comision_porcentaje / 100) if venta.comision_porcentaje else 0
                ventas_data.append({
                    'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
                    'lote': str(lote.numero) if lote else '',
                    'cliente': f"{venta.cliente.nombre} {venta.cliente.apellido}" if venta.cliente else '',
                    'cuota': 0,
                    'concepto': cobranza.concepto or getattr(cobranza, 'tipo_cobranza', ''),
                    'porcentaje': venta.comision_porcentaje or 0,
                    'importe': importe_extra,
                    'fechaPago': cobranza.fecha_cobro.strftime('%d/%m/%Y'),
                    'comision': comision_extra,
                    'comisionVenta': comision_venta,
                    'comisionCuotas': comision_extra,
                    'fraccion_id': lote.manzana.fraccion.id if lote and lote.manzana and lote.manzana.fraccion else None
                })
                comision_cuotas_venta += comision_extra
                total_comision_cuotas += comision_extra
                if lote and lote.manzana and lote.manzana.fraccion:
                    fraccion_id = lote.manzana.fraccion.id
                    if fraccion_id not in fracciones_dict:
                        fracciones_dict[fraccion_id] = 0
                    fracciones_dict[fraccion_id] += comision_extra
            
            total_vendedor += comision_cuotas_venta  # Sumar comisiones de cuotas + entrega/refuerzo
        
        # Solo incluir vendedores que realmente tengan comisiones a cobrar
        # IMPORTANTE: Verificar que haya comisiones calculadas (total_vendedor > 0) Y hay ventas con datos
        # Además, verificar que las comisiones en ventas_data sean > 0
        tiene_comisiones = len(ventas_data) > 0 and total_vendedor > 0
        
        # Verificación adicional: asegurar que al menos una venta tenga comisión > 0
        if tiene_comisiones:
            # Verificar que al menos una venta tenga comisión > 0
            tiene_comisiones_reales = any(v.get('comision', 0) > 0 for v in ventas_data)
            if not tiene_comisiones_reales:
                tiene_comisiones = False
                logger.debug(f"[COMISION-VENDEDORES] Vendedor {vendedor.nombre} excluido: no tiene comisiones reales > 0")
        
        # Log para debugging
        if not tiene_comisiones and len(ventas) > 0:
            logger.debug(f"[COMISION-VENDEDORES] Vendedor {vendedor.nombre} excluido: ventas_data={len(ventas_data)}, total_vendedor={total_vendedor}")
        
        if tiene_comisiones:
            # Calcular total por fracción (suma de todas las fracciones)
            # Por ahora, totalFraccion = 0 (no se agrupa por fracción)
            total_fraccion = 0
            
            # Total general = totalFraccion + totalVendedor
            # Si totalFraccion = 0, entonces totalGeneral = totalVendedor
            total_general_vendedor = total_vendedor  # Simplificado: siempre igual a totalVendedor cuando totalFraccion = 0
            
            comisiones_data.append({
                'vendedor': vendedor.nombre,
                'fraccion': '',
                'manzana': '',
                'ventas': ventas_data,
                'totalFraccion': total_fraccion,  # Por ahora 0
                'totalVendedor': total_vendedor,  # Comisiones de vendedor (por cuotas pagadas)
                'totalComisionVenta': total_comision_venta,  # Comisiones por venta (solo para referencia, NO se suma)
                'totalGeneral': total_general_vendedor  # Total general = totalVendedor (cuando totalFraccion = 0)
            })
            total_general += total_general_vendedor
            logger.debug(f"[COMISION-VENDEDORES] Vendedor {vendedor.nombre} incluido: totalVendedor={total_vendedor}, totalGeneral={total_general_vendedor}")
    
    return jsonify({
        'fechaDesde': fecha_desde or date.today().isoformat(),
        'fechaHasta': fecha_hasta or date.today().isoformat(),
        'comisiones': comisiones_data
    }), 200

@reportes_bp.route('/planilla-caja', methods=['GET'])
@permiso_required('reportes', 'listar')
def planilla_caja(current_user):
    """GET /api/reportes/planilla-caja - Planilla de caja del día"""
    fecha = request.args.get('fecha', str(date.today()))
    try:
        fecha_obj = datetime.fromisoformat(fecha).date()
    except:
        fecha_obj = date.today()
    
    cobranzas = Cobranza.query.filter(
        Cobranza.fecha_cobro == fecha_obj,
        Cobranza.anulado == False
    ).all()
    
    cobranzas_data = []
    total_cobrado = 0
    total_iva = 0
    total_interes = 0
    
    for cobranza in cobranzas:
        cuota = cobranza.cuota if hasattr(cobranza, 'cuota') else (Cuota.query.get(cobranza.cuota_id) if cobranza.cuota_id else None)
        venta = None
        lote = None
        cliente = None
        if cuota:
            venta = cuota.venta
            lote = venta.lote if venta else None
            cliente = venta.cliente if venta else None
        elif getattr(cobranza, 'venta_id', None):
            venta = Venta.query.get(cobranza.venta_id)
            lote = venta.lote if venta else None
            cliente = venta.cliente if venta else None
        
        if not venta:
            continue
        
        fraccion_nombre = ''
        if lote and lote.manzana and lote.manzana.fraccion:
            fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)
        
        hora = '0:00'
        if cobranza.fecha_creacion:
            hora = cobranza.fecha_creacion.strftime('%H:%M')
        
        tipo_cob = getattr(cobranza, 'tipo_cobranza', None) or 'cuota'
        if cuota:
            cuota_info = {
                'numero_cuota': cuota.numero_cuota,
                'total_cuotas': len(venta.cuotas) if venta else 0,
                'mes': cuota.fecha_vencimiento.strftime('%b/%Y').lower() if cuota.fecha_vencimiento else ''
            }
        else:
            cuota_info = {
                'numero_cuota': 0,
                'total_cuotas': len(venta.cuotas) if venta else 0,
                'mes': (cobranza.concepto or tipo_cob).lower()[:20]
            }
        
        cobranza_dict = cobranza.to_dict()
        cobranza_dict.update({
            'fraccion': fraccion_nombre,
            'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
            'lote': str(lote.numero) if lote else '',
            'cliente': f"{cliente.nombre} {cliente.apellido}" if cliente else '',
            'hora': hora,
            'cuota': cuota_info,
            'tipo_cobranza': tipo_cob
        })
        
        cobranzas_data.append(cobranza_dict)
        total_cobrado += cobranza.total_cobrado or 0
        total_iva += cobranza.iva_cobrado or 0
        total_interes += cobranza.interes_cobrado or 0
    
    return jsonify({
        'fecha': fecha_obj.isoformat(),
        'cobranzas': cobranzas_data,
        'resumen': {
            'cantidad_recibos': len(cobranzas_data),
            'total_cobrado': total_cobrado,
            'total_iva': total_iva,
            'total_interes': total_interes
        }
    }), 200

@reportes_bp.route('/saldo-fraccion', methods=['GET'])
@permiso_required('reportes', 'listar')
def saldo_fraccion(current_user):
    """GET /api/reportes/saldo-fraccion - Saldo por fracción"""
    fraccion_id = request.args.get('fraccion_id', type=int)
    fecha_corte = request.args.get('fecha_corte', str(date.today()))
    
    try:
        fecha_corte_obj = datetime.fromisoformat(fecha_corte).date()
    except:
        fecha_corte_obj = date.today()
    
    # Todos los lotes de la fracción (Libre, Vendido, Recuperado, etc.), ordenados por manzana y lote
    query = Lote.query.join(Manzana)
    if fraccion_id:
        query = query.filter(Manzana.fraccion_id == fraccion_id)
    query = query.order_by(Manzana.numero.asc(), Lote.numero.asc())
    lotes = query.all()
    lotes_data = []

    # Obtener información de la fracción si se especificó
    fraccion_nombre = ''
    fraccion_numero = ''
    if fraccion_id:
        fraccion_obj = Fraccion.query.get(fraccion_id)
        if fraccion_obj:
            fraccion_nombre = fraccion_obj.nombre or ''
            fraccion_numero = str(fraccion_obj.numero) if fraccion_obj.numero else ''

    for lote in lotes:
        # Estado: siempre el de base de datos; solo primera letra en mayúscula
        estado_raw = (lote.estado or 'Disponible').strip()
        estado_mostrar = estado_raw.capitalize() if estado_raw else 'Disponible'

        venta_activa = Venta.query.filter_by(lote_id=lote.id, estado='Vendido').first()
        estado_lote = (lote.estado or '').strip()
        es_libre = estado_lote.lower() == 'libre' or estado_lote == ''

        if venta_activa:
            cuotas_no_pagadas = Cuota.query.filter_by(
                venta_id=venta_activa.id,
                estado='Pendiente'
            ).count()
            cuotas_pendientes = Cuota.query.filter_by(
                venta_id=venta_activa.id,
                estado='Pendiente'
            ).all()
            monto_recaudar = sum(c.saldo or c.total or 0 for c in cuotas_pendientes)
            cliente_obj = getattr(venta_activa, 'cliente', None)
            if cliente_obj:
                cliente_nombre = f"{getattr(cliente_obj, 'nombre', '')} {getattr(cliente_obj, 'apellido', '')}".strip()
            else:
                cliente_nombre = '(Sin asignar)'
            precio_total = venta_activa.precio_neto or venta_activa.precio or 0
        else:
            cuotas_no_pagadas = 0
            cliente_nombre = ''
            precio_total = lote.precio or 0
            if es_libre:
                monto_recaudar = precio_total
            else:
                monto_recaudar = 0

        lotes_data.append({
            'manzana': lote.manzana.numero if lote.manzana else '',
            'lote': lote.numero,
            'estado': estado_mostrar,
            'cliente': cliente_nombre,
            'cuotasNoPagadas': cuotas_no_pagadas,
            'montoARecaudar': monto_recaudar,
            'precioTotal': precio_total
        })
    
    return jsonify({
        'fraccion': fraccion_id or '',
        'fraccionNumero': fraccion_numero,
        'fraccionNombre': fraccion_nombre,
        'fechaCorte': fecha_corte_obj.isoformat(),
        'lotes': lotes_data
    }), 200

@reportes_bp.route('/comparativo-cobranza', methods=['GET'])
@permiso_required('reportes', 'listar')
def comparativo_cobranza(current_user):
    """GET /api/reportes/comparativo-cobranza - Comparativo de cobranza ideal vs real por fracción"""
    fecha_desde = request.args.get('fecha_desde', type=str)
    fecha_hasta = request.args.get('fecha_hasta', type=str)
    
    if not fecha_desde or not fecha_hasta:
        return jsonify({'error': 'Fechas requeridas'}), 400
    
    try:
        desde = datetime.fromisoformat(fecha_desde).date()
        hasta = datetime.fromisoformat(fecha_hasta).date()
    except:
        return jsonify({'error': 'Formato de fecha inválido'}), 400
    
    # Obtener todas las ventas activas
    ventas = Venta.query.filter_by(estado='Vendido').all()
    
    # Estructura: {fraccion_id: {mes_key: {cobranzaIdeal, cobranzaReal}}}
    fracciones_dict = {}
    
    # Calcular cobranza ideal (cuotas que deberían haberse pagado) agrupado por fracción
    for venta in ventas:
        lote = venta.lote
        if not lote or not lote.manzana or not lote.manzana.fraccion:
            continue
        
        fraccion = lote.manzana.fraccion
        fraccion_id = fraccion.id
        fraccion_nombre = fraccion.nombre or str(fraccion.numero)
        
        if fraccion_id not in fracciones_dict:
            fracciones_dict[fraccion_id] = {
                'fraccion': fraccion_nombre,
                'fraccionNumero': fraccion.numero,
                'meses': {}
            }
        
        for cuota in venta.cuotas:
            if cuota.fecha_vencimiento >= desde and cuota.fecha_vencimiento <= hasta:
                mes_key = cuota.fecha_vencimiento.strftime('%Y-%m')
                if mes_key not in fracciones_dict[fraccion_id]['meses']:
                    fracciones_dict[fraccion_id]['meses'][mes_key] = {
                        'mes': cuota.fecha_vencimiento.strftime('%b/%Y'),
                        'cobranzaIdeal': 0,
                        'cobranzaReal': 0
                    }
                fracciones_dict[fraccion_id]['meses'][mes_key]['cobranzaIdeal'] += cuota.total or 0
    
    # Calcular cobranza real (cobranzas registradas, incl. entrega y refuerzo) agrupado por fracción
    cobranzas = Cobranza.query.filter(
        Cobranza.fecha_cobro >= desde,
        Cobranza.fecha_cobro <= hasta,
        Cobranza.anulado == False
    ).all()
    
    for cobranza in cobranzas:
        cuota = cobranza.cuota if hasattr(cobranza, 'cuota') else (Cuota.query.get(cobranza.cuota_id) if cobranza.cuota_id else None)
        if cuota:
            venta = cuota.venta
        elif getattr(cobranza, 'venta_id', None):
            venta = Venta.query.get(cobranza.venta_id)
        else:
            continue
        if not venta:
            continue
        lote = venta.lote if venta else None
        
        if not lote or not lote.manzana or not lote.manzana.fraccion:
            continue
        
        fraccion_id = lote.manzana.fraccion.id
        fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)
        
        if fraccion_id not in fracciones_dict:
            fracciones_dict[fraccion_id] = {
                'fraccion': fraccion_nombre,
                'fraccionNumero': lote.manzana.fraccion.numero,
                'meses': {}
            }
        
        mes_key = cobranza.fecha_cobro.strftime('%Y-%m')
        if mes_key not in fracciones_dict[fraccion_id]['meses']:
            fracciones_dict[fraccion_id]['meses'][mes_key] = {
                'mes': cobranza.fecha_cobro.strftime('%b/%Y'),
                'cobranzaIdeal': 0,
                'cobranzaReal': 0
            }
        fracciones_dict[fraccion_id]['meses'][mes_key]['cobranzaReal'] += cobranza.total_cobrado or 0
    
    # Convertir a lista de fracciones con sus meses
    comparativo = []
    for fraccion_id, data in fracciones_dict.items():
        meses_list = list(data['meses'].values())
        meses_list.sort(key=lambda x: x['mes'])
        comparativo.append({
            'fraccion': data['fraccion'],
            'fraccionNumero': data['fraccionNumero'],
            'meses': meses_list
        })
    
    # Ordenar por número de fracción
    comparativo.sort(key=lambda x: x['fraccionNumero'])
    
    return jsonify({
        'desde': desde.isoformat(),
        'hasta': hasta.isoformat(),
        'comparativo': comparativo
    }), 200

@reportes_bp.route('/clientes-reclamo', methods=['GET'])
@permiso_required('reportes', 'listar')
def clientes_reclamo(current_user):
    """GET /api/reportes/clientes-reclamo - Clientes para reclamo"""
    hoy = date.today()
    fecha_corte = request.args.get('fecha_corte', str(hoy))
    fraccion_id = request.args.get('fraccion_id', type=int)
    incluir_telefono = request.args.get('incluir_telefono', 'true') == 'true'
    incluir_direccion = request.args.get('incluir_direccion', 'true') == 'true'
    
    try:
        fecha_corte_obj = datetime.fromisoformat(fecha_corte).date()
    except:
        fecha_corte_obj = hoy
    
    # Similar a clientes-atrasados pero con formato específico para reclamos
    # Excluir cuotas con capital e iva en 0 (no tienen deuda real)
    query = Cuota.query.join(Venta).join(Cliente).filter(
        Cuota.fecha_vencimiento < fecha_corte_obj,
        Cuota.estado.in_(['Pendiente', 'Vencida']),
        Venta.estado == 'Vendido',
        or_(
            Cuota.capital > 0,
            Cuota.iva > 0,
            Cuota.total > 0
        )
    )
    
    if fraccion_id:
        query = query.join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    
    cuotas_vencidas = query.all()
    
    # Usar (cliente.id, venta.id) como clave para evitar mezclar cuotas de diferentes ventas del mismo cliente
    clientes_dict = {}
    
    for cuota in cuotas_vencidas:
        venta = cuota.venta
        cliente = venta.cliente
        lote = venta.lote
        
        # Clave única por cliente y venta (un cliente puede tener múltiples ventas/lotes)
        clave = (cliente.id, venta.id)
        
        if clave not in clientes_dict:
            # Obtener última cuota pagada
            ult_cuota_pagada = Cuota.query.join(Cobranza, Cuota.id == Cobranza.cuota_id).filter(
                Cuota.venta_id == venta.id,
                Cuota.estado == 'Pagada'
            ).order_by(Cuota.numero_cuota.desc()).first()
            
            fec_ult_pago = ''
            if ult_cuota_pagada:
                cobranza_ult = Cobranza.query.filter_by(cuota_id=ult_cuota_pagada.id).first()
                if cobranza_ult:
                    fec_ult_pago = cobranza_ult.fecha_cobro.strftime('%d/%m/%Y')
            
            ult_cuota_atrasada = Cuota.query.filter(
                Cuota.venta_id == venta.id,
                Cuota.fecha_vencimiento < fecha_corte_obj,
                Cuota.estado.in_(['Pendiente', 'Vencida']),
                or_(
                    Cuota.capital > 0,
                    Cuota.iva > 0,
                    Cuota.total > 0
                )
            ).order_by(Cuota.numero_cuota.asc()).first()
            
            # Calcular totales - SOLO para esta venta específica
            # Excluir cuotas pagadas y cuotas con capital e iva en 0 (no tienen deuda real)
            cuotas_atrasadas = Cuota.query.filter(
                Cuota.venta_id == venta.id,
                Cuota.fecha_vencimiento < fecha_corte_obj,
                Cuota.estado.in_(['Pendiente', 'Vencida']),
                or_(
                    Cuota.capital > 0,
                    Cuota.iva > 0,
                    Cuota.total > 0
                )
            ).all()
            
            # Calcular total pagado: cobranzas de cuotas de esta venta + entrega/refuerzo/contado de esta venta
            cobranzas_cuotas = Cobranza.query.join(Cuota).filter(
                Cuota.venta_id == venta.id,
                Cobranza.anulado == False
            ).all()
            cobranzas_extra = Cobranza.query.filter(
                Cobranza.venta_id == venta.id,
                Cobranza.tipo_cobranza.in_(['entrega', 'refuerzo', 'contado']),
                Cobranza.anulado == False
            ).all()
            total_pagado = sum(float(c.total_cobrado or 0) for c in cobranzas_cuotas) + sum(float(c.total_cobrado or 0) for c in cobranzas_extra)
            
            importe_cuotas, iva_cuotas, intereses, iva_intereses, total_deuda = _totales_cuotas_atrasadas_venta(
                venta, cuotas_atrasadas, fecha_corte_obj
            )
            
            # Solo incluir clientes que realmente tengan deuda pendiente
            # Verificar que haya cuotas atrasadas con monto > 0
            # Asegurar que tanto importe_cuotas como total_deuda sean > 0 para evitar casos con 0
            tiene_deuda_real = (
                len(cuotas_atrasadas) > 0 and 
                (importe_cuotas + iva_cuotas) > 0 and 
                total_deuda > 0
            )
            
            # Log para debugging (solo si no tiene deuda real pero tiene cuotas atrasadas)
            if len(cuotas_atrasadas) > 0 and not tiene_deuda_real:
                logger.debug(f"[CLIENTES-RECLAMO] Cliente {cliente.id} - Venta {venta.id} excluido: "
                           f"cuotas_atrasadas={len(cuotas_atrasadas)}, "
                           f"importe_cuotas={importe_cuotas}, iva_cuotas={iva_cuotas}, "
                           f"total_deuda={total_deuda}")
            
            if tiene_deuda_real:
                clientes_dict[clave] = {
                    'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
                    'lote': str(lote.numero) if lote else '',
                    'cliente': f"{cliente.nombre} {cliente.apellido}",
                    'direccion': cliente.direccion_particular if incluir_direccion else '',
                    'telefono': cliente.telefono_particular if incluir_telefono else '',
                    'vtoUltPago': ult_cuota_pagada.fecha_vencimiento.strftime('%d/%m/%Y') if ult_cuota_pagada else '',
                    'fecUltPago': fec_ult_pago,
                    'ultPagada': str(ult_cuota_pagada.numero_cuota) if ult_cuota_pagada else '',
                    'ultAtras': str(ult_cuota_atrasada.numero_cuota) if ult_cuota_atrasada else '',
                    'atraso': (fecha_corte_obj - ult_cuota_atrasada.fecha_vencimiento).days if ult_cuota_atrasada else 0,
                    'importeCuotas': importe_cuotas + iva_cuotas,
                    'totalPagado': total_pagado,
                    'intereses': intereses + iva_intereses,
                    'totalDeuda': total_deuda,
                    'observacion': ''
                }
        
        # Actualizar días de atraso solo si la venta está en el dict (tiene deuda real)
        if clave in clientes_dict:
            dias_atraso = (fecha_corte_obj - cuota.fecha_vencimiento).days
            if dias_atraso > clientes_dict[clave]['atraso']:
                clientes_dict[clave]['atraso'] = dias_atraso
    
    return jsonify({'reclamos': list(clientes_dict.values())}), 200

@reportes_bp.route('/registro-lotes', methods=['GET'])
@permiso_required('reportes', 'listar')
def registro_lotes(current_user):
    """GET /api/reportes/registro-lotes - Registro de lotes por cliente"""
    cliente_id = request.args.get('cliente_id', type=int)
    fraccion_id = request.args.get('fraccion_id', type=int)
    manzana = request.args.get('manzana', type=str)
    lote = request.args.get('lote', type=str)
    
    if not cliente_id:
        return jsonify({'error': 'Cliente requerido'}), 400
    
    cliente = Cliente.query.get_or_404(cliente_id)
    ventas = Venta.query.filter_by(cliente_id=cliente_id, estado='Vendido')
    
    if fraccion_id:
        ventas = ventas.join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    
    ventas = ventas.all()
    
    pagos_data = []
    fraccion_nombre = ''
    manzana_num = ''
    lote_num = ''
    
    for venta in ventas:
        lote_obj = venta.lote
        if lote_obj and lote_obj.manzana:
            if not fraccion_nombre and lote_obj.manzana.fraccion:
                fraccion_nombre = lote_obj.manzana.fraccion.nombre or str(lote_obj.manzana.fraccion.numero)
            if not manzana_num:
                manzana_num = str(lote_obj.manzana.numero)
            if not lote_num:
                lote_num = str(lote_obj.numero)
        
        for cuota in venta.cuotas:
            cobranza = Cobranza.query.filter_by(cuota_id=cuota.id).first()
            if cobranza:
                # Calcular saldo acumulado
                saldo_anterior = 0
                for c_ant in venta.cuotas:
                    if c_ant.numero_cuota < cuota.numero_cuota and c_ant.estado != 'Pagada':
                        saldo_anterior += c_ant.saldo if c_ant.saldo else c_ant.total
                saldo = saldo_anterior if cuota.estado == 'Pagada' else (saldo_anterior + cuota.total)
                
                pagos_data.append({
                    'fecha': cobranza.fecha_cobro.strftime('%d/%m/%Y'),
                    'cobrador': cobranza.cobrador.nombre if cobranza.cobrador else '',
                    'cuota': cuota.numero_cuota,
                    'importe': cuota.capital or 0,
                    'interes': cuota.interes or 0,
                    'total': cobranza.total_cobrado or 0,
                    'saldo': saldo
                })
    
    # Ordenar por fecha
    pagos_data.sort(key=lambda x: x['fecha'])
    
    return jsonify({
        'fraccion': fraccion_id or '',
        'manzana': manzana or manzana_num,
        'lote': lote or lote_num,
        'cliente': f"{cliente.nombre} {cliente.apellido}",
        'pagos': pagos_data
    }), 200

@reportes_bp.route('/ventas-periodo', methods=['GET'])
@permiso_required('reportes', 'listar')
def ventas_periodo(current_user):
    """GET /api/reportes/ventas-periodo - Ventas por período"""
    fecha_desde = request.args.get('fecha_desde', type=str)
    fecha_hasta = request.args.get('fecha_hasta', type=str)
    fraccion_id = request.args.get('fraccion_id', type=int)
    vendedor_id = request.args.get('vendedor_id', type=int)
    
    if not fecha_desde or not fecha_hasta:
        return jsonify({'error': 'Fechas requeridas'}), 400
    
    try:
        desde = datetime.fromisoformat(fecha_desde).date()
        hasta = datetime.fromisoformat(fecha_hasta).date()
    except:
        return jsonify({'error': 'Formato de fecha inválido'}), 400
    
    query = Venta.query.filter(
        Venta.fecha >= desde,
        Venta.fecha <= hasta,
        Venta.estado == 'Vendido'
    )
    
    if fraccion_id:
        query = query.join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    
    if vendedor_id:
        query = query.filter(Venta.vendedor_id == vendedor_id)
    
    ventas = query.all()
    
    ventas_data = []
    total_ventas = 0
    total_cuotas = 0
    
    for venta in ventas:
        lote = venta.lote
        fraccion_nombre = ''
        if lote and lote.manzana and lote.manzana.fraccion:
            fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)
        
        cliente_nombre = f"{venta.cliente.nombre} {venta.cliente.apellido}" if venta.cliente else ''
        vendedor_nombre = venta.vendedor.nombre if venta.vendedor else ''
        
        base_precio = int(round(float(venta.precio or 0)))
        iva_pct_v = int(round(float(getattr(venta, 'iva_porcentaje', None) or 5)))
        iva_venta = float(iva_linea_70_30_int_guaranies(base_precio, iva_pct_v))

        ventas_data.append({
            'fecha': venta.fecha.strftime('%d/%m/%Y'),
            'numeroVenta': venta.numero_venta,
            'fraccion': fraccion_nombre,
            'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
            'lote': str(lote.numero) if lote else '',
            'cliente': cliente_nombre,
            'vendedor': vendedor_nombre,
            'precio': venta.precio or 0,
            'descuento': (venta.precio or 0) * ((venta.descuento_porcentaje or 0) / 100),
            'iva': iva_venta,
            'precioNeto': venta.precio_neto or venta.precio or 0,
            'cantidadCuotas': venta.cantidad_cuotas or 0,
            'formaPago': venta.forma_pago or ''
        })
        
        total_ventas += venta.precio_neto or venta.precio or 0
        total_cuotas += venta.cantidad_cuotas or 0
    
    return jsonify({
        'fechaDesde': desde.isoformat(),
        'fechaHasta': hasta.isoformat(),
        'ventas': ventas_data,
        'resumen': {
            'totalVentas': len(ventas_data),
            'totalMonto': total_ventas,
            'totalCuotas': total_cuotas
        }
    }), 200

@reportes_bp.route('/cobranzas-periodo', methods=['GET'])
@permiso_required('reportes', 'listar')
def cobranzas_periodo(current_user):
    """GET /api/reportes/cobranzas-periodo - Cobranzas por período"""
    fecha_desde = request.args.get('fecha_desde', type=str)
    fecha_hasta = request.args.get('fecha_hasta', type=str)
    fraccion_id = request.args.get('fraccion_id', type=int)
    estado = request.args.get('estado', 'todos')  # todos, pendientes, pagadas
    
    if not fecha_desde or not fecha_hasta:
        return jsonify({'error': 'Fechas requeridas'}), 400
    
    try:
        desde = datetime.fromisoformat(fecha_desde).date()
        hasta = datetime.fromisoformat(fecha_hasta).date()
    except:
        return jsonify({'error': 'Formato de fecha inválido'}), 400
    
    query = Cobranza.query.filter(
        Cobranza.fecha_cobro >= desde,
        Cobranza.fecha_cobro <= hasta,
        Cobranza.anulado == False
    )
    cobranzas = query.all()
    # Filtrar por fracción en Python para incluir tanto cobranzas de cuotas como entrega/refuerzo
    
    cobranzas_data = []
    total_cobrado = 0
    total_capital = 0
    total_interes = 0
    total_iva = 0
    
    for cobranza in cobranzas:
        cuota = cobranza.cuota if hasattr(cobranza, 'cuota') else (Cuota.query.get(cobranza.cuota_id) if cobranza.cuota_id else None)
        if cuota:
            venta = cuota.venta
        elif getattr(cobranza, 'venta_id', None):
            venta = Venta.query.get(cobranza.venta_id)
        else:
            continue
        if not venta:
            continue
        if fraccion_id and venta.lote and venta.lote.manzana and venta.lote.manzana.fraccion_id != fraccion_id:
            continue
        lote = venta.lote if venta else None
        cliente = venta.cliente if venta else None
        
        if cuota:
            if estado == 'pendientes' and cuota.estado == 'Pagada':
                continue
            if estado == 'pagadas' and cuota.estado != 'Pagada':
                continue
            estado_cuota = cuota.estado or 'Pendiente'
            numero_cuota = cuota.numero_cuota
        else:
            estado_cuota = 'Pagada'
            numero_cuota = 0
        
        fraccion_nombre = ''
        if lote and lote.manzana and lote.manzana.fraccion:
            fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)
        
        cobranzas_data.append({
            'fecha': cobranza.fecha_cobro.strftime('%d/%m/%Y'),
            'numeroRecibo': cobranza.numero_recibo or '',
            'fraccion': fraccion_nombre,
            'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
            'lote': str(lote.numero) if lote else '',
            'cliente': f"{cliente.nombre} {cliente.apellido}" if cliente else '',
            'cuota': numero_cuota,
            'concepto': (cobranza.concepto or '') if not cuota else '',
            'capital': cobranza.importe_cuota or 0,
            'interes': cobranza.interes_cobrado or 0,
            'iva': cobranza.iva_cobrado or 0,
            'total': cobranza.total_cobrado or 0,
            'estado': estado_cuota,
            'tipo_cobranza': getattr(cobranza, 'tipo_cobranza', None) or 'cuota'
        })
        
        total_cobrado += cobranza.total_cobrado or 0
        total_capital += cobranza.importe_cuota or 0
        total_interes += cobranza.interes_cobrado or 0
        total_iva += cobranza.iva_cobrado or 0
    
    return jsonify({
        'fechaDesde': desde.isoformat(),
        'fechaHasta': hasta.isoformat(),
        'cobranzas': cobranzas_data,
        'resumen': {
            'totalCobranzas': len(cobranzas_data),
            'totalCobrado': total_cobrado,
            'totalCapital': total_capital,
            'totalInteres': total_interes,
            'totalIva': total_iva
        }
    }), 200

@reportes_bp.route('/lotes-disponibles', methods=['GET'])
@permiso_required('reportes', 'listar')
def lotes_disponibles(current_user):
    """GET /api/reportes/lotes-disponibles - Lotes disponibles"""
    fraccion_id = request.args.get('fraccion_id', type=int)
    
    logger.info(f'[LOTES-DISPONIBLES] Solicitud recibida - Usuario: {current_user.nombre}, Fraccion ID: {fraccion_id}')
    
    # Filtrar lotes disponibles: todos excepto vendidos y cancelados
    # Incluir: Libre, Recuperado, Reservado, None, vacío, o cualquier otro estado que no sea Vendido/Cancelado
    # Simplificar: excluir solo los que están explícitamente vendidos o cancelados
    query = Lote.query.filter(
        or_(
            Lote.estado.is_(None),
            Lote.estado == '',
            Lote.estado.notin_(['Vendido', 'Cancelado'])
        )
    )
    
    # Si se especifica fracción, filtrar por ella
    if fraccion_id and fraccion_id > 0:
        logger.info(f'[LOTES-DISPONIBLES] Filtrando por fracción: {fraccion_id}')
        query = query.join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    else:
        # Si no se especifica fracción, incluir todos los lotes pero asegurar que tengan manzana
        logger.info('[LOTES-DISPONIBLES] Sin filtro de fracción, incluyendo todas las fracciones')
        query = query.join(Manzana)
    
    # Cargar relaciones necesarias
    from sqlalchemy.orm import joinedload
    query = query.options(joinedload(Lote.manzana).joinedload(Manzana.fraccion))
    
    lotes = query.all()
    logger.info(f'[LOTES-DISPONIBLES] Lotes encontrados: {len(lotes)}')
    
    lotes_data = []
    
    for lote in lotes:
        try:
            fraccion_nombre = ''
            if lote.manzana and lote.manzana.fraccion:
                fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)
            
            # Calcular superficie usando el método del modelo
            superficie = lote.calcular_superficie() if hasattr(lote, 'calcular_superficie') else 0
            
            lotes_data.append({
                'fraccion': fraccion_nombre,
                'manzana': str(lote.manzana.numero) if lote.manzana else '',
                'lote': str(lote.numero),
                'superficie': superficie,
                'precio': lote.precio or 0,
                'estado': lote.estado or 'Libre',
                'observaciones': lote.notas or ''  # Corregido: usar 'notas' en lugar de 'observaciones'
            })
        except Exception as e:
            logger.warning(f'[LOTES-DISPONIBLES] Error al procesar lote {lote.id}: {e}')
            continue
    
    # Ordenar por fracción, manzana y lote
    lotes_data.sort(key=lambda x: (x['fraccion'], x['manzana'], int(x['lote']) if x['lote'].isdigit() else 0))
    
    logger.info(f'[LOTES-DISPONIBLES] Reporte generado: {len(lotes_data)} lotes')
    
    return jsonify({
        'lotes': lotes_data,
        'resumen': {
            'totalLotes': len(lotes_data),
            'totalSuperficie': sum(l['superficie'] for l in lotes_data),
            'valorTotal': sum(l['precio'] for l in lotes_data)
        }
    }), 200

@reportes_bp.route('/consulta-transferencias', methods=['GET'])
@permiso_required('reportes', 'listar')
def consulta_transferencias(current_user):
    """GET /api/reportes/consulta-transferencias - Consulta de transferencias de lotes"""
    cliente_id = request.args.get('cliente_id', type=int)
    fraccion_id = request.args.get('fraccion_id', type=int)
    fecha_desde = request.args.get('fecha_desde', type=str)
    fecha_hasta = request.args.get('fecha_hasta', type=str)
    
    query = Venta.query.filter_by(estado='Vendido')
    
    if cliente_id:
        query = query.filter_by(cliente_id=cliente_id)
    
    if fraccion_id:
        query = query.join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    
    if fecha_desde:
        try:
            desde = datetime.fromisoformat(fecha_desde).date()
            query = query.filter(Venta.fecha >= desde)
        except:
            pass
    
    if fecha_hasta:
        try:
            hasta = datetime.fromisoformat(fecha_hasta).date()
            query = query.filter(Venta.fecha <= hasta)
        except:
            pass
    
    ventas = query.all()
    
    transferencias_data = []
    
    for venta in ventas:
        lote = venta.lote
        fraccion_nombre = ''
        if lote and lote.manzana and lote.manzana.fraccion:
            fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)
        
        # Buscar historial de cambios de la venta (transferencias)
        historial = HistorialVenta.query.filter_by(venta_id=venta.id).order_by(HistorialVenta.fecha_cambio.desc()).all()
        
        # Obtener cliente anterior del historial si existe
        cliente_anterior = ''
        if historial and len(historial) > 0:
            # El primer registro del historial tiene el cliente anterior
            primer_historial = historial[-1]  # El más antiguo
            if primer_historial.cliente_anterior:
                cliente_anterior = f"{primer_historial.cliente_anterior.nombre} {primer_historial.cliente_anterior.apellido}"
        
        transferencias_data.append({
            'fecha': venta.fecha.strftime('%d/%m/%Y'),
            'numeroVenta': venta.numero_venta,
            'fraccion': fraccion_nombre,
            'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
            'lote': str(lote.numero) if lote else '',
            'clienteAnterior': cliente_anterior,
            'clienteActual': f"{venta.cliente.nombre} {venta.cliente.apellido}" if venta.cliente else '',
            'precio': venta.precio or 0,
            'estado': venta.estado or 'Vendido',
            'transferencias': len(historial)
        })
    
    return jsonify({
        'transferencias': transferencias_data,
        'resumen': {
            'totalTransferencias': len(transferencias_data)
        }
    }), 200

@reportes_bp.route('/cobranzas-realizadas', methods=['GET'])
@permiso_required('reportes', 'listar')
def cobranzas_realizadas(current_user):
    """GET /api/reportes/cobranzas-realizadas - Cobranzas realizadas con filtros (incl. entrega, refuerzo y contado)"""
    fecha_desde = request.args.get('fecha_desde', type=str)
    fecha_hasta = request.args.get('fecha_hasta', type=str)
    fraccion_id = request.args.get('fraccion_id', type=int)
    
    query = Cobranza.query.filter(Cobranza.anulado == False)
    
    if fecha_desde:
        try:
            desde = datetime.fromisoformat(fecha_desde).date()
            query = query.filter(Cobranza.fecha_cobro >= desde)
        except:
            pass
    
    if fecha_hasta:
        try:
            hasta = datetime.fromisoformat(fecha_hasta).date()
            query = query.filter(Cobranza.fecha_cobro <= hasta)
        except:
            pass
    
    cobranzas = query.order_by(Cobranza.fecha_cobro.desc()).all()
    
    cobranzas_data = []
    for cobranza in cobranzas:
        cuota = cobranza.cuota if hasattr(cobranza, 'cuota') else (Cuota.query.get(cobranza.cuota_id) if cobranza.cuota_id else None)
        if cuota:
            venta = cuota.venta
        elif getattr(cobranza, 'venta_id', None):
            venta = Venta.query.get(cobranza.venta_id)
        else:
            continue
        if not venta:
            continue
        if fraccion_id and venta.lote and venta.lote.manzana and venta.lote.manzana.fraccion_id != fraccion_id:
            continue
        lote = venta.lote if venta else None
        cliente = venta.cliente if venta else None
        
        fraccion_nombre = ''
        if lote and lote.manzana and lote.manzana.fraccion:
            fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)
        
        numero_cuota = cuota.numero_cuota if cuota else 0
        concepto_extra = (cobranza.concepto or '') if not cuota else ''
        
        cobranzas_data.append({
            'fecha': cobranza.fecha_cobro.strftime('%d/%m/%Y'),
            'numeroRecibo': cobranza.numero_recibo or '',
            'fraccion': fraccion_nombre,
            'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
            'lote': str(lote.numero) if lote else '',
            'cliente': f"{cliente.nombre} {cliente.apellido}" if cliente else '',
            'cuota': numero_cuota,
            'concepto': concepto_extra,
            'total': cobranza.total_cobrado or 0,
            'tipo_cobranza': getattr(cobranza, 'tipo_cobranza', None) or 'cuota'
        })
    
    return jsonify({
        'fechaDesde': fecha_desde or '',
        'fechaHasta': fecha_hasta or '',
        'cobranzas': cobranzas_data
    }), 200

@reportes_bp.route('/consulta-vencimientos', methods=['GET'])
@permiso_required('reportes', 'listar')
def consulta_vencimientos(current_user):
    """GET /api/reportes/consulta-vencimientos - Consulta de vencimientos de cuotas"""
    fraccion_id = request.args.get('fraccion_id', type=int)
    manzana = request.args.get('manzana', type=str)
    lote = request.args.get('lote', type=str)
    vencidos_hasta = request.args.get('vencidos_hasta', type=str)
    
    hoy = date.today()
    if vencidos_hasta:
        try:
            fecha_corte = datetime.fromisoformat(vencidos_hasta).date()
        except:
            fecha_corte = hoy
    else:
        fecha_corte = hoy
    
    query = Cuota.query.join(Venta).filter(
        Cuota.fecha_vencimiento <= fecha_corte,
        Venta.estado == 'Vendido'
    )
    
    if fraccion_id:
        query = query.join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    
    if manzana:
        query = query.join(Lote).join(Manzana).filter(Manzana.numero == manzana)
    
    if lote:
        query = query.join(Lote).filter(Lote.numero == lote)
    
    cuotas = query.order_by(Cuota.fecha_vencimiento.asc()).all()
    
    vencimientos_data = []
    total_importe = 0
    total_iva = 0
    total_interes = 0
    total_general = 0
    
    for cuota in cuotas:
        venta = cuota.venta
        lote_obj = venta.lote if venta else None
        
        # Calcular mora (días de atraso)
        mora = max(0, (fecha_corte - cuota.fecha_vencimiento).days) if cuota.fecha_vencimiento else 0
        
        importe, iva, interes, total = _importe_cuota_vencimiento_cuadro(cuota, venta, fecha_corte)

        vencimientos_data.append({
            'vencimiento': cuota.fecha_vencimiento.strftime('%d/%m/%Y') if cuota.fecha_vencimiento else '',
            'cuota': cuota.numero_cuota,
            'mora': mora,
            'importe': importe,
            'iva': iva,
            'interes': interes,
            'total': total
        })
        
        total_importe += importe
        total_iva += iva
        total_interes += interes
        total_general += total
    
    return jsonify({
        'vencidosHasta': fecha_corte.isoformat(),
        'vencimientos': vencimientos_data,
        'resumen': {
            'cantidadCuotas': len(vencimientos_data),
            'totalImporte': total_importe,
            'totalIva': total_iva,
            'totalInteres': total_interes,
            'totalGeneral': total_general
        }
    }), 200

@reportes_bp.route('/rendicion-propietario', methods=['GET'])
@permiso_required('reportes', 'listar')
def rendicion_propietario(current_user):
    """GET /api/reportes/rendicion-propietario - Planilla general de rendición al propietario"""
    fecha_desde = request.args.get('fecha_desde', type=str)
    fecha_hasta = request.args.get('fecha_hasta', type=str)
    fraccion_id = request.args.get('fraccion_id', type=int)
    
    if not fecha_desde or not fecha_hasta:
        return jsonify({'error': 'Fechas requeridas'}), 400
    
    try:
        desde = datetime.fromisoformat(fecha_desde).date()
        hasta = datetime.fromisoformat(fecha_hasta).date()
    except:
        return jsonify({'error': 'Formato de fecha inválido'}), 400
    
    # Obtener cobranzas del período: con cuota (join) y entrega/refuerzo/contado (por venta_id)
    from sqlalchemy.orm import joinedload
    
    query_cuotas = Cobranza.query.options(
        joinedload(Cobranza.cuota).joinedload(Cuota.venta).joinedload(Venta.lote).joinedload(Lote.manzana).joinedload(Manzana.fraccion),
        joinedload(Cobranza.cuota).joinedload(Cuota.venta).joinedload(Venta.cliente)
    ).filter(
        Cobranza.fecha_cobro >= desde,
        Cobranza.fecha_cobro <= hasta,
        Cobranza.anulado == False,
        Cobranza.cuota_id.isnot(None)
    )
    if fraccion_id:
        query_cuotas = query_cuotas.join(Cuota).join(Venta).join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    cobranzas_cuotas = query_cuotas.all()
    
    query_extra = Cobranza.query.options(
        joinedload(Cobranza.venta).joinedload(Venta.lote).joinedload(Lote.manzana).joinedload(Manzana.fraccion),
        joinedload(Cobranza.venta).joinedload(Venta.cliente)
    ).filter(
        Cobranza.fecha_cobro >= desde,
        Cobranza.fecha_cobro <= hasta,
        Cobranza.anulado == False,
        Cobranza.venta_id.isnot(None),
        Cobranza.tipo_cobranza.in_(['entrega', 'refuerzo', 'contado'])
    )
    if fraccion_id:
        query_extra = query_extra.join(Venta).join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    cobranzas_extra = query_extra.all()
    
    cobranzas = list(cobranzas_cuotas) + list(cobranzas_extra)
    
    # Agrupar por fracción y propietario
    rendiciones_data = []
    fracciones_dict = {}
    
    # Rastrear ventas que ya tienen comisión por venta aplicada (para evitar duplicados)
    ventas_con_comision_venta = set()
    
    for cobranza in cobranzas:
        cuota = cobranza.cuota if hasattr(cobranza, 'cuota') else (Cuota.query.get(cobranza.cuota_id) if cobranza.cuota_id else None)
        if cuota:
            venta = cuota.venta if hasattr(cuota, 'venta') else Venta.query.get(cuota.venta_id)
        elif getattr(cobranza, 'venta_id', None):
            venta = cobranza.venta if hasattr(cobranza, 'venta') else Venta.query.get(cobranza.venta_id)
        else:
            logger.warning(f'[RENDICION] Cobranza {cobranza.id} sin cuota ni venta')
            continue
        if not venta:
            continue
        
        lote = venta.lote if hasattr(venta, 'lote') else Lote.query.get(venta.lote_id)
        if not lote:
            continue
        manzana = lote.manzana if hasattr(lote, 'manzana') else Manzana.query.get(lote.manzana_id)
        if not manzana:
            continue
        fraccion = manzana.fraccion if hasattr(manzana, 'fraccion') else Fraccion.query.get(manzana.fraccion_id)
        if not fraccion:
            continue
        
        fraccion_key = fraccion.id
        
        if fraccion_key not in fracciones_dict:
            # Determinar qué tipo de comisión se está usando y su porcentaje
            comision_porcentaje = 0
            if fraccion.comision_administracion and fraccion.comision_administracion > 0:
                comision_porcentaje = fraccion.comision_administracion
            elif fraccion.comision_venta and fraccion.comision_venta > 0:
                comision_porcentaje = fraccion.comision_venta
            
            fracciones_dict[fraccion_key] = {
                'fraccion': fraccion.nombre or str(fraccion.numero),
                'fraccionNumero': fraccion.numero,
                'propietario': fraccion.propietarios or '',
                'comisionPorcentaje': comision_porcentaje,
                'pagos': [],
                'totalImporte': 0,
                'totalInteres': 0,
                'totalDescuentoCapital': 0,
                'totalDescuentoInteres': 0,
                'totalGeneral': 0,
                'totalIvaInteres': 0,
                'totalComision': 0,
                'totalNeto': 0
            }
        
        # Calcular comisión
        importe_cuota = cobranza.importe_cuota or (cuota.capital if cuota else 0) or 0
        interes = cobranza.interes_cobrado or (cuota.interes if cuota else 0) or 0
        total_cobrado = cobranza.total_cobrado or 0
        
        comision = 0
        numero_cuota_display = cuota.numero_cuota if cuota else 0
        mes_display = _formatear_mes_espanol(cuota.fecha_vencimiento) if cuota and cuota.fecha_vencimiento else (cobranza.concepto or '-')[:15]
        
        # Función auxiliar para verificar si una cuota está en el rango de comisiones
        def cuota_en_rango_comision(numero_cuota, rangos_str):
            """Verifica si una cuota está en el rango especificado para comisión"""
            if not rangos_str or not rangos_str.strip():
                return True  # Si no hay restricción, todas las cuotas aplican
            
            try:
                cuotas_permitidas = set()
                
                # Formato "1-2-3" (cuotas individuales separadas por guión)
                if rangos_str.count('-') > 1 and ',' not in rangos_str:
                    partes = rangos_str.split('-')
                    for parte in partes:
                        parte = parte.strip()
                        if parte:
                            cuotas_permitidas.add(int(parte))
                elif ',' in rangos_str:
                    # Formato con comas: "1,2,3" o "1-3,5-8"
                    partes = rangos_str.split(',')
                    for parte in partes:
                        parte = parte.strip()
                        if '-' in parte:
                            inicio, fin = parte.split('-')
                            for i in range(int(inicio.strip()), int(fin.strip()) + 1):
                                cuotas_permitidas.add(i)
                        else:
                            cuotas_permitidas.add(int(parte))
                elif '-' in rangos_str:
                    # Formato "1-3" - un solo rango
                    inicio, fin = rangos_str.split('-')
                    for i in range(int(inicio.strip()), int(fin.strip()) + 1):
                        cuotas_permitidas.add(i)
                else:
                    # Un solo número
                    cuotas_permitidas.add(int(rangos_str.strip()))
                
                return numero_cuota in cuotas_permitidas
            except:
                # Si hay error al parsear, aplicar a todas las cuotas
                return True
        
        # Calcular comisión según el tipo. Si la cobranza ya tiene comision_administrativa guardada, usarla (entrega/refuerzo o ya calculada).
        if getattr(cobranza, 'comision_administrativa', None) is not None and (cobranza.comision_administrativa or 0) >= 0:
            comision = float(cobranza.comision_administrativa or 0)
        elif cuota and cuota_en_rango_comision(cuota.numero_cuota, fraccion.cuotas_comision) and (fraccion.comision_venta or 0) > 0:
            # Cuota en rango "por venta" (100% a inmobiliaria): no se suma comisión administrativa
            comision = 0.0
        elif (not cuota) or (getattr(fraccion, 'comision_administracion_cuotas', None) or 0) > 0 or (getattr(fraccion, 'comision_administracion_contado', None) or 0) > 0 or (fraccion.comision_administracion or 0) > 0:
            # Comisión por administración: % sobre (cuota + interés); para entrega/refuerzo ya puede estar en cobranza
            if not cuota and (getattr(cobranza, 'comision_administrativa', None) or 0) > 0:
                comision = float(cobranza.comision_administrativa or 0)
            else:
                base_comision = importe_cuota + interes
                if (venta.forma_pago or '').lower() == 'contado':
                    pct = getattr(fraccion, 'comision_administracion_contado', None) or fraccion.comision_administracion or 0
                else:
                    pct = getattr(fraccion, 'comision_administracion_cuotas', None) or fraccion.comision_administracion or 0
                if pct and pct > 0:
                    comision = base_comision * (float(pct) / 100)
        elif cuota and fraccion.comision_venta and fraccion.comision_venta > 0:
            # Comisión por venta: se calcula sobre el precio total de la venta (capital sin intereses)
            # Solo se cobra una vez por venta, en la primera cuota cobrada del período
            venta_id = venta.id
            
            # Verificar si ya se aplicó comisión por venta a esta venta
            if venta_id not in ventas_con_comision_venta:
                # Calcular comisión sobre el precio total de la venta (solo capital, sin intereses)
                precio_venta = venta.precio_neto or venta.precio or 0
                comision = precio_venta * (fraccion.comision_venta / 100)
                # Marcar esta venta como ya procesada
                ventas_con_comision_venta.add(venta_id)
            # Si ya se aplicó, comision = 0 (ya está inicializado)
        
        # Calcular IVA sobre interés - SIEMPRE 10% del monto de intereses
        iva_interes = 0
        if venta.iva_interes and interes > 0:
            iva_interes = iva_interes_moratorio(interes)
        
        # Neto = Total - IVA Interés - Comisión
        neto = total_cobrado - iva_interes - comision
        
        fracciones_dict[fraccion_key]['pagos'].append({
            'fechaPago': cobranza.fecha_cobro.strftime('%d/%m/%Y'),
            'manzana': str(lote.manzana.numero) if lote.manzana else '',
            'lote': str(lote.numero),
            'cliente': f"{venta.cliente.nombre} {venta.cliente.apellido}" if venta.cliente else '',
            'cuota': numero_cuota_display,
            'mes': mes_display,
            'importe': importe_cuota,
            'interes': interes,
            'descuentoCapital': cobranza.descuento_capital or 0,
            'descuentoInteres': cobranza.descuento_interes or 0,
            'total': total_cobrado,
            'ivaInteres': iva_interes,
            'comision': comision,
            'neto': neto
        })
        
        fracciones_dict[fraccion_key]['totalImporte'] += importe_cuota
        fracciones_dict[fraccion_key]['totalInteres'] += interes
        fracciones_dict[fraccion_key]['totalDescuentoCapital'] += (cobranza.descuento_capital or 0)
        fracciones_dict[fraccion_key]['totalDescuentoInteres'] += (cobranza.descuento_interes or 0)
        fracciones_dict[fraccion_key]['totalGeneral'] += total_cobrado
        fracciones_dict[fraccion_key]['totalIvaInteres'] += iva_interes
        fracciones_dict[fraccion_key]['totalComision'] += comision
        fracciones_dict[fraccion_key]['totalNeto'] += neto
    
    # Calcular deducciones legales
    for fraccion_key, data in fracciones_dict.items():
        fraccion = Fraccion.query.get(fraccion_key)
        if not fraccion:
            continue
        
        # IVA sobre comisión (10% del IVA)
        iva_comision = data['totalComision'] * 0.10
        
        # Resolución N° 5Ley 6380 2.4% (sobre el neto)
        resolucion_6380 = data['totalNeto'] * 0.024
        
        data['deducciones'] = {
            'ivaComision': iva_comision,
            'resolucion6380': resolucion_6380,
            'totalDeducciones': iva_comision + resolucion_6380,
            'netoRendir': data['totalNeto'] - (iva_comision + resolucion_6380)
        }
    
    rendiciones_data = list(fracciones_dict.values())
    
    return jsonify({
        'fechaDesde': desde.isoformat(),
        'fechaHasta': hasta.isoformat(),
        'rendiciones': rendiciones_data
    }), 200

@reportes_bp.route('/presupuesto-cobranza', methods=['GET'])
@permiso_required('reportes', 'listar')
def presupuesto_cobranza(current_user):
    """GET /api/reportes/presupuesto-cobranza - Presupuesto de cobranza por mes"""
    mes = request.args.get('mes', type=str)  # Formato: YYYY-MM
    fraccion_id = request.args.get('fraccion_id', type=int)
    
    if not mes:
        mes = date.today().strftime('%Y-%m')
    
    try:
        año, mes_num = mes.split('-')
        año = int(año)
        mes_num = int(mes_num)
    except:
        return jsonify({'error': 'Formato de mes inválido (debe ser YYYY-MM)'}), 400

    hoy = date.today()

    # Obtener todas las ventas activas
    query = Venta.query.filter_by(estado='Vendido')
    
    if fraccion_id:
        query = query.join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    
    ventas = query.all()
    
    # Filtrar cuotas que vencen en el mes especificado
    cuotas_presupuesto = []
    for venta in ventas:
        for cuota in venta.cuotas:
            if cuota.fecha_vencimiento and cuota.fecha_vencimiento.year == año and cuota.fecha_vencimiento.month == mes_num:
                if cuota.estado in ['Pendiente', 'Vencida']:
                    lote = venta.lote
                    fraccion_nombre = ''
                    if lote and lote.manzana and lote.manzana.fraccion:
                        fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)

                    imp, iv, inter, tot = _importe_cuota_vencimiento_cuadro(cuota, venta, hoy)

                    cuotas_presupuesto.append({
                        'fraccion': fraccion_nombre,
                        'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
                        'lote': str(lote.numero) if lote else '',
                        'cliente': f"{venta.cliente.nombre} {venta.cliente.apellido}" if venta.cliente else '',
                        'cuota': cuota.numero_cuota,
                        'fechaVencimiento': cuota.fecha_vencimiento.strftime('%d/%m/%Y') if cuota.fecha_vencimiento else '',
                        'importe': imp,
                        'iva': iv,
                        'interes': inter,
                        'total': tot
                    })
    
    # Calcular totales
    total_importe = sum(c['importe'] for c in cuotas_presupuesto)
    total_iva = sum(c['iva'] for c in cuotas_presupuesto)
    total_interes = sum(c['interes'] for c in cuotas_presupuesto)
    total_general = sum(c['total'] for c in cuotas_presupuesto)
    
    return jsonify({
        'mes': mes,
        'cuotas': cuotas_presupuesto,
        'resumen': {
            'cantidadCuotas': len(cuotas_presupuesto),
            'totalImporte': total_importe,
            'totalIva': total_iva,
            'totalInteres': total_interes,
            'totalGeneral': total_general
        }
    }), 200

@reportes_bp.route('/clientes-por-fraccion', methods=['GET'])
@permiso_required('reportes', 'listar')
def clientes_por_fraccion(current_user):
    """GET /api/reportes/clientes-por-fraccion - Listado de clientes agrupados por fracción"""
    fraccion_id = request.args.get('fraccion_id', type=int)
    
    query = Venta.query.filter_by(estado='Vendido')
    
    if fraccion_id:
        query = query.join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    
    ventas = query.all()
    
    fracciones_dict = {}
    
    for venta in ventas:
        lote = venta.lote
        if not lote or not lote.manzana or not lote.manzana.fraccion:
            continue
        
        fraccion = lote.manzana.fraccion
        fraccion_key = fraccion.id
        
        if fraccion_key not in fracciones_dict:
            fracciones_dict[fraccion_key] = {
                'fraccion': fraccion.nombre or str(fraccion.numero),
                'fraccionNumero': fraccion.numero,
                'clientes': []
            }
        
        cliente_nombre = f"{venta.cliente.nombre} {venta.cliente.apellido}" if venta.cliente else ''
        
        # Verificar si el cliente ya está en la lista
        cliente_existe = any(c['cliente'] == cliente_nombre for c in fracciones_dict[fraccion_key]['clientes'])
        
        if not cliente_existe:
            fracciones_dict[fraccion_key]['clientes'].append({
                'cliente': cliente_nombre,
                'manzana': str(lote.manzana.numero) if lote.manzana else '',
                'lote': str(lote.numero),
                'numeroVenta': venta.numero_venta,
                'precio': venta.precio_neto or venta.precio or 0
            })
    
    clientes_data = []
    for fraccion_key, data in fracciones_dict.items():
        clientes_data.append(data)
    
    return jsonify({
        'fracciones': clientes_data
    }), 200

@reportes_bp.route('/consulta-fracciones', methods=['GET'])
@permiso_required('reportes', 'listar')
def consulta_fracciones(current_user):
    """GET /api/reportes/consulta-fracciones - Consulta de fracciones con detalles"""
    fracciones = Fraccion.query.filter_by(activo=True).order_by(Fraccion.numero.asc()).all()
    
    fracciones_data = []
    for fraccion in fracciones:
        fracciones_data.append({
            'numero': fraccion.numero,
            'nombre': fraccion.nombre or '',
            'distrito': fraccion.distrito or '',
            'departamento': fraccion.departamento or '',
            'numeroFinca': fraccion.numero_finca or '',
            'numeroPadron': fraccion.numero_padron or '',
            'superficieLotes': fraccion.superficie_lotes or 0,
            'superficieCalles': fraccion.superficie_calles or 0,
            'superficiePlaza': fraccion.superficie_plaza or 0,
            'superficieTotal': (fraccion.superficie_lotes or 0) + (fraccion.superficie_calles or 0) + (fraccion.superficie_plaza or 0),
            'cantidadManzanas': fraccion.cantidad_manzanas or 0,
            'cantidadLotes': fraccion.cantidad_lotes or 0
        })
    
    return jsonify({
        'fracciones': fracciones_data
    }), 200

@reportes_bp.route('/cuadro-anual-ingresos', methods=['GET'])
@permiso_required('reportes', 'listar')
def cuadro_anual_ingresos(current_user):
    """GET /api/reportes/cuadro-anual-ingresos - Cuadro anual de ingresos"""
    anio = request.args.get('anio', type=int)
    
    if not anio:
        anio = date.today().year
    
    # Obtener TODAS las cobranzas del año (sin filtros de fracción)
    cobranzas = Cobranza.query.filter(
        func.extract('year', Cobranza.fecha_cobro) == anio
    ).all()
    
    # Agrupar por mes
    ingresos_por_mes = {}
    for mes in range(1, 13):
        ingresos_por_mes[mes] = {
            'mes': mes,
            'mesNombre': ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 
                          'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][mes-1],
            'totalIngresos': 0,
            'cantidadCobranzas': 0
        }
    
    for cobranza in cobranzas:
        mes = cobranza.fecha_cobro.month
        ingresos_por_mes[mes]['totalIngresos'] += cobranza.total_cobrado or 0
        ingresos_por_mes[mes]['cantidadCobranzas'] += 1
    
    ingresos_data = list(ingresos_por_mes.values())
    total_anual = sum(m['totalIngresos'] for m in ingresos_data)
    
    return jsonify({
        'anio': anio,
        'ingresos': ingresos_data,
        'totalAnual': total_anual
    }), 200

@reportes_bp.route('/documentos-cobrar', methods=['GET'])
@permiso_required('reportes', 'listar')
def documentos_cobrar(current_user):
    """GET /api/reportes/documentos-cobrar - Documentos pendientes de cobro"""
    vencidos_hasta = request.args.get('vencidos_hasta', type=str)
    
    hoy = date.today()
    if vencidos_hasta:
        try:
            fecha_corte = datetime.fromisoformat(vencidos_hasta).date()
        except:
            fecha_corte = hoy
    else:
        fecha_corte = hoy
    
    # Obtener cuotas vencidas
    cuotas_vencidas = Cuota.query.join(Venta).filter(
        Cuota.fecha_vencimiento <= fecha_corte,
        Cuota.estado.in_(['Pendiente', 'Vencida']),
        Venta.estado == 'Vendido'
    ).all()
    
    documentos_data = []
    for cuota in cuotas_vencidas:
        venta = cuota.venta
        lote = venta.lote if venta else None
        
        fraccion_nombre = ''
        if lote and lote.manzana and lote.manzana.fraccion:
            fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)
        
        documentos_data.append({
            'fecha': cuota.fecha_vencimiento.strftime('%d/%m/%Y') if cuota.fecha_vencimiento else '',
            'cliente': f"{venta.cliente.nombre} {venta.cliente.apellido}" if venta.cliente else '',
            'venta': venta.numero_venta,
            'fraccion': fraccion_nombre,
            'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
            'lote': str(lote.numero) if lote else '',
            'importe': cuota.total or 0
        })
    
    return jsonify({
        'vencidosHasta': fecha_corte.isoformat(),
        'documentos': documentos_data
    }), 200