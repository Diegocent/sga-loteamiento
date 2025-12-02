from flask import Blueprint, request, jsonify
from models import db, Cobranza, Venta, Cliente, CierreCaja, Cuota, Vendedor, Lote, Fraccion, Manzana, HistorialVenta
from auth import token_required
from datetime import datetime, date, timedelta
from sqlalchemy import func, and_, or_

reportes_bp = Blueprint('reportes', __name__, url_prefix='/api/reportes')

@reportes_bp.route('/estado-cuenta', methods=['GET'])
@token_required
def estado_cuenta(current_user):
    """GET /api/reportes/estado-cuenta - Genera reporte de estado de cuenta"""
    cliente_id = request.args.get('cliente_id', type=int)
    venta_id = request.args.get('venta_id', type=int)
    incluir = request.args.get('incluir', 'todas')  # todas, pendientes, pagadas
    
    if not cliente_id:
        return jsonify({'error': 'Cliente requerido'}), 400
    
    cliente = Cliente.query.get_or_404(cliente_id)
    
    # Filtrar ventas
    query = Venta.query.filter_by(cliente_id=cliente_id, estado='Vendido')
    if venta_id:
        query = query.filter_by(id=venta_id)
    ventas = query.all()
    
    cuotas_data = []
    total_pagado = 0
    total_adeudado = 0
    
    for venta in ventas:
        lote = venta.lote
        for cuota in venta.cuotas:
            # Aplicar filtro de incluir
            if incluir == 'pendientes' and cuota.estado == 'Pagada':
                continue
            if incluir == 'pagadas' and cuota.estado != 'Pagada':
                continue
            
            # Obtener fecha de pago si existe cobranza
            fecha_pago = None
            cobranza = Cobranza.query.filter_by(cuota_id=cuota.id).first()
            if cobranza:
                fecha_pago = cobranza.fecha_cobro.strftime('%d/%m/%Y')
            
            # Calcular saldo acumulado
            saldo_anterior = 0
            if cuota.numero_cuota > 1:
                # Sumar saldos de cuotas anteriores
                for c_ant in venta.cuotas:
                    if c_ant.numero_cuota < cuota.numero_cuota:
                        if c_ant.estado != 'Pagada':
                            saldo_anterior += c_ant.saldo if c_ant.saldo else c_ant.total
            
            saldo = (saldo_anterior + cuota.total) if cuota.estado != 'Pagada' else 0
            
            # Calcular descuentos aplicados
            descuento = 0
            if cobranza:
                descuento = (cobranza.descuento_capital or 0) + (cobranza.descuento_interes or 0)
            
            cuota_info = {
                'numero': cuota.numero_cuota,
                'mes': cuota.fecha_vencimiento.strftime('%b/%Y').lower() if cuota.fecha_vencimiento else '',
                'importe': cuota.capital or 0,
                'interes': cuota.interes or 0,
                'descuento': descuento,
                'total': cuota.total or 0,
                'fechaPago': fecha_pago,
                'saldo': saldo
            }
            
            cuotas_data.append(cuota_info)
            
            if cuota.estado == 'Pagada':
                total_pagado += cuota.total or 0
            else:
                total_adeudado += cuota.total or 0
    
    # Ordenar cuotas por número
    cuotas_data.sort(key=lambda x: x['numero'])
    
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
@token_required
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
        
        if cliente.id not in clientes_dict:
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
            
            importe_cuotas = sum(c.capital or 0 for c in cuotas_atrasadas)
            iva_cuotas = sum(c.iva or 0 for c in cuotas_atrasadas)
            intereses = sum(c.interes or 0 for c in cuotas_atrasadas)
            # Calcular IVA sobre intereses si aplica
            iva_intereses = 0
            if venta.iva_interes and venta.iva_porcentaje:
                iva_intereses = intereses * (venta.iva_porcentaje / 100)
            total_deuda = importe_cuotas + iva_cuotas + intereses + iva_intereses
            
            clientes_dict[cliente.id] = {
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
        if dias_atraso > clientes_dict[cliente.id]['atraso']:
            clientes_dict[cliente.id]['atraso'] = dias_atraso
    
    return jsonify(list(clientes_dict.values())), 200

@reportes_bp.route('/comision-vendedores', methods=['GET'])
@token_required
def comision_vendedores(current_user):
    """GET /api/reportes/comision-vendedores - Reporte de comisiones"""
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
        
        for venta in ventas:
            lote = venta.lote
            fraccion_nombre = ''
            if lote and lote.manzana and lote.manzana.fraccion:
                fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)
            
            # Obtener cuotas pagadas para calcular comisiones
            cuotas_pagadas = Cuota.query.join(Cobranza, Cuota.id == Cobranza.cuota_id).filter(
                Cuota.venta_id == venta.id,
                Cuota.estado == 'Pagada'
            ).all()
            
            for cuota in cuotas_pagadas:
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
                        'comision': comision_cuota
                    })
                    total_vendedor += comision_cuota
        
        if ventas_data or total_vendedor > 0:
            comisiones_data.append({
                'vendedor': vendedor.nombre,
                'fraccion': '',
                'manzana': '',
                'ventas': ventas_data,
                'totalFraccion': 0,
                'totalVendedor': total_vendedor,
                'totalGeneral': total_vendedor
            })
            total_general += total_vendedor
    
    # Actualizar total general en todos los registros
    for item in comisiones_data:
        item['totalGeneral'] = total_general
    
    return jsonify({
        'fechaDesde': fecha_desde or date.today().isoformat(),
        'fechaHasta': fecha_hasta or date.today().isoformat(),
        'comisiones': comisiones_data
    }), 200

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

@reportes_bp.route('/saldo-fraccion', methods=['GET'])
@token_required
def saldo_fraccion(current_user):
    """GET /api/reportes/saldo-fraccion - Saldo por fracción"""
    fraccion_id = request.args.get('fraccion_id', type=int)
    fecha_corte = request.args.get('fecha_corte', str(date.today()))
    
    try:
        fecha_corte_obj = datetime.fromisoformat(fecha_corte).date()
    except:
        fecha_corte_obj = date.today()
    
    query = Lote.query.join(Manzana)
    if fraccion_id:
        query = query.filter(Manzana.fraccion_id == fraccion_id)
    
    lotes = query.all()
    lotes_data = []
    
    for lote in lotes:
        venta_activa = Venta.query.filter_by(lote_id=lote.id, estado='Vendido').first()
        
        if venta_activa:
            # Contar cuotas no pagadas
            cuotas_no_pagadas = Cuota.query.filter_by(
                venta_id=venta_activa.id,
                estado='Pendiente'
            ).count()
            
            # Calcular monto a recaudar
            cuotas_pendientes = Cuota.query.filter_by(
                venta_id=venta_activa.id,
                estado='Pendiente'
            ).all()
            
            monto_recaudar = sum(c.saldo or c.total or 0 for c in cuotas_pendientes)
            
            cliente_nombre = f"{venta_activa.cliente.nombre} {venta_activa.cliente.apellido}" if venta_activa.cliente else ''
        else:
            cuotas_no_pagadas = 0
            monto_recaudar = 0
            cliente_nombre = ''
        
        lotes_data.append({
            'manzana': lote.manzana.numero if lote.manzana else '',
            'lote': lote.numero,
            'estado': lote.estado or 'Disponible',
            'cliente': cliente_nombre,
            'cuotasNoPagadas': cuotas_no_pagadas,
            'montoARecaudar': monto_recaudar,
            'precioTotal': venta_activa.precio_neto if venta_activa else 0
        })
    
    return jsonify({
        'fraccion': fraccion_id or '',
        'fechaCorte': fecha_corte_obj.isoformat(),
        'lotes': lotes_data
    }), 200

@reportes_bp.route('/comparativo-cobranza', methods=['GET'])
@token_required
def comparativo_cobranza(current_user):
    """GET /api/reportes/comparativo-cobranza - Comparativo de cobranza ideal vs real"""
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
    
    comparativo = []
    meses = {}
    
    # Agrupar por mes
    current = desde
    while current <= hasta:
        mes_key = current.strftime('%Y-%m')
        if mes_key not in meses:
            meses[mes_key] = {
                'mes': current.strftime('%b/%Y'),
                'cobranzaIdeal': 0,
                'cobranzaReal': 0
            }
        current += timedelta(days=32)
        current = current.replace(day=1)
    
    # Calcular cobranza ideal (cuotas que deberían haberse pagado)
    for venta in ventas:
        for cuota in venta.cuotas:
            if cuota.fecha_vencimiento >= desde and cuota.fecha_vencimiento <= hasta:
                mes_key = cuota.fecha_vencimiento.strftime('%Y-%m')
                if mes_key in meses:
                    meses[mes_key]['cobranzaIdeal'] += cuota.total or 0
    
    # Calcular cobranza real (cobranzas registradas)
    cobranzas = Cobranza.query.filter(
        Cobranza.fecha_cobro >= desde,
        Cobranza.fecha_cobro <= hasta
    ).all()
    
    for cobranza in cobranzas:
        mes_key = cobranza.fecha_cobro.strftime('%Y-%m')
        if mes_key in meses:
            meses[mes_key]['cobranzaReal'] += cobranza.total_cobrado or 0
    
    comparativo = list(meses.values())
    
    return jsonify({
        'desde': desde.isoformat(),
        'hasta': hasta.isoformat(),
        'comparativo': comparativo
    }), 200

@reportes_bp.route('/clientes-reclamo', methods=['GET'])
@token_required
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
    query = Cuota.query.join(Venta).join(Cliente).filter(
        Cuota.fecha_vencimiento < fecha_corte_obj,
        Cuota.estado.in_(['Pendiente', 'Vencida']),
        Venta.estado == 'Vendido'
    )
    
    if fraccion_id:
        query = query.join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    
    cuotas_vencidas = query.all()
    
    clientes_dict = {}
    
    for cuota in cuotas_vencidas:
        venta = cuota.venta
        cliente = venta.cliente
        lote = venta.lote
        
        if cliente.id not in clientes_dict:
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
                Cuota.estado.in_(['Pendiente', 'Vencida'])
            ).order_by(Cuota.numero_cuota.asc()).first()
            
            # Calcular totales
            cuotas_atrasadas = Cuota.query.filter(
                Cuota.venta_id == venta.id,
                Cuota.fecha_vencimiento < fecha_corte_obj,
                Cuota.estado.in_(['Pendiente', 'Vencida'])
            ).all()
            
            # Calcular total pagado
            cuotas_pagadas = Cuota.query.join(Cobranza, Cuota.id == Cobranza.cuota_id).filter(
                Cuota.venta_id == venta.id,
                Cuota.estado == 'Pagada'
            ).all()
            total_pagado = sum(c.total or 0 for c in cuotas_pagadas)
            
            importe_cuotas = sum(c.capital or 0 for c in cuotas_atrasadas)
            iva_cuotas = sum(c.iva or 0 for c in cuotas_atrasadas)
            intereses = sum(c.interes or 0 for c in cuotas_atrasadas)
            iva_intereses = 0
            if venta.iva_interes and venta.iva_porcentaje:
                iva_intereses = intereses * (venta.iva_porcentaje / 100)
            total_deuda = importe_cuotas + iva_cuotas + intereses + iva_intereses
            
            clientes_dict[cliente.id] = {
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
        
        dias_atraso = (fecha_corte_obj - cuota.fecha_vencimiento).days
        if dias_atraso > clientes_dict[cliente.id]['atraso']:
            clientes_dict[cliente.id]['atraso'] = dias_atraso
    
    return jsonify({'reclamos': list(clientes_dict.values())}), 200

@reportes_bp.route('/registro-lotes', methods=['GET'])
@token_required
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
@token_required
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
            'iva': (venta.precio_neto or venta.precio or 0) * ((venta.iva_porcentaje or 0) / 100),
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
@token_required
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
        Cobranza.fecha_cobro <= hasta
    )
    
    if fraccion_id:
        query = query.join(Cuota).join(Venta).join(Lote).join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    
    cobranzas = query.all()
    
    cobranzas_data = []
    total_cobrado = 0
    total_capital = 0
    total_interes = 0
    total_iva = 0
    
    for cobranza in cobranzas:
        cuota = cobranza.cuota if hasattr(cobranza, 'cuota') else Cuota.query.get(cobranza.cuota_id)
        if not cuota:
            continue
        
        venta = cuota.venta
        lote = venta.lote if venta else None
        cliente = venta.cliente if venta else None
        
        # Aplicar filtro de estado
        if estado == 'pendientes' and cuota.estado == 'Pagada':
            continue
        if estado == 'pagadas' and cuota.estado != 'Pagada':
            continue
        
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
            'cuota': cuota.numero_cuota,
            'capital': cobranza.capital_cobrado or 0,
            'interes': cobranza.interes_cobrado or 0,
            'iva': cobranza.iva_cobrado or 0,
            'total': cobranza.total_cobrado or 0,
            'estado': cuota.estado or 'Pendiente'
        })
        
        total_cobrado += cobranza.total_cobrado or 0
        total_capital += cobranza.capital_cobrado or 0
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
@token_required
def lotes_disponibles(current_user):
    """GET /api/reportes/lotes-disponibles - Lotes disponibles"""
    fraccion_id = request.args.get('fraccion_id', type=int)
    estado = request.args.get('estado', 'Libre')  # Libre, Disponible, etc.
    
    query = Lote.query.filter(Lote.estado.in_(['Libre', 'Disponible']))
    
    if fraccion_id:
        query = query.join(Manzana).filter(Manzana.fraccion_id == fraccion_id)
    
    lotes = query.all()
    
    lotes_data = []
    
    for lote in lotes:
        fraccion_nombre = ''
        if lote.manzana and lote.manzana.fraccion:
            fraccion_nombre = lote.manzana.fraccion.nombre or str(lote.manzana.fraccion.numero)
        
        lotes_data.append({
            'fraccion': fraccion_nombre,
            'manzana': str(lote.manzana.numero) if lote.manzana else '',
            'lote': str(lote.numero),
            'superficie': lote.superficie or 0,
            'precio': lote.precio or 0,
            'estado': lote.estado or 'Libre',
            'observaciones': lote.observaciones or ''
        })
    
    # Ordenar por fracción, manzana y lote
    lotes_data.sort(key=lambda x: (x['fraccion'], x['manzana'], int(x['lote']) if x['lote'].isdigit() else 0))
    
    return jsonify({
        'lotes': lotes_data,
        'resumen': {
            'totalLotes': len(lotes_data),
            'totalSuperficie': sum(l['superficie'] for l in lotes_data),
            'valorTotal': sum(l['precio'] for l in lotes_data)
        }
    }), 200

@reportes_bp.route('/consulta-transferencias', methods=['GET'])
@token_required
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
        
        # Buscar historial de cambios del lote
        historial = HistorialVenta.query.filter_by(lote_id=lote.id).order_by(HistorialVenta.fecha_cambio.desc()).all()
        
        transferencias_data.append({
            'fecha': venta.fecha.strftime('%d/%m/%Y'),
            'numeroVenta': venta.numero_venta,
            'fraccion': fraccion_nombre,
            'manzana': str(lote.manzana.numero) if lote and lote.manzana else '',
            'lote': str(lote.numero) if lote else '',
            'clienteAnterior': '',  # Se puede obtener del historial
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
