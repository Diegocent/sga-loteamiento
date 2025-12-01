from flask import Blueprint, request, jsonify
from models import db, Venta, Cuota, Cliente, Lote, Manzana, Fraccion, Vendedor, TipoComision, Usuario
from auth import token_required, supervisor_required
from datetime import datetime, timedelta

ventas_bp = Blueprint('ventas', __name__, url_prefix='/api/ventas')

@ventas_bp.route('', methods=['GET'])
@token_required
def get_ventas(current_user):
    """GET /api/ventas - Lista todas las ventas"""
    ventas = Venta.query.all()
    ventas_out = []
    for v in ventas:
        vdict = v.to_dict()

        # ensure fecha is an ISO string (to avoid nulls/objects)
        try:
            vdict['fecha'] = v.fecha.isoformat() if getattr(v, 'fecha', None) is not None else None
        except Exception:
            # fallback: if to_dict already provided a value, keep it
            vdict['fecha'] = vdict.get('fecha')

        # provide a friendly display date (locale formatting can be handled client-side too)
        try:
            vdict['fecha_display'] = v.fecha.strftime('%Y-%m-%d') if getattr(v, 'fecha', None) is not None else None
        except Exception:
            vdict['fecha_display'] = vdict.get('fecha')

        # Attach nested cliente and vendedor objects when available to simplify frontend mapping
        try:
            vdict['cliente'] = v.cliente.to_dict() if getattr(v, 'cliente', None) is not None else None
            if vdict['cliente']:
                vdict['cliente_nombre'] = f"{vdict['cliente'].get('nombre','') or ''} {vdict['cliente'].get('apellido','') or ''}".strip() or None
            else:
                vdict['cliente_nombre'] = vdict.get('cliente_nombre')
        except Exception:
            vdict['cliente'] = None
            vdict['cliente_nombre'] = vdict.get('cliente_nombre')

        try:
            vdict['vendedor'] = v.vendedor.to_dict() if getattr(v, 'vendedor', None) is not None else None
            if vdict['vendedor']:
                vdict['vendedor_nombre'] = f"{vdict['vendedor'].get('nombre','') or ''} {vdict['vendedor'].get('apellido','') or ''}".strip() or None
            else:
                vdict['vendedor_nombre'] = vdict.get('vendedor_nombre')
        except Exception:
            vdict['vendedor'] = None
            vdict['vendedor_nombre'] = vdict.get('vendedor_nombre')

        ventas_out.append(vdict)

    return jsonify(ventas_out), 200

@ventas_bp.route('', methods=['POST'])
@supervisor_required
def create_venta(current_user):
    """POST /api/ventas - Crea nueva venta"""
    data = request.get_json()

    lote_id = data.get('lote_id')
    cliente_id = data.get('cliente_id')
    vendedor_id = data.get('vendedor_id')
    plan_comision_id = data.get('plan_comision_id')

    errors = {}

    if lote_id is None:
        errors['lote_id'] = 'lote_id es requerido'
    else:
        if not Lote.query.get(lote_id):
            errors['lote_id'] = f'Lote con id {lote_id} no encontrado'

    if cliente_id is None:
        errors['cliente_id'] = 'cliente_id es requerido'
    else:
        if not Cliente.query.get(cliente_id):
            errors['cliente_id'] = f'Cliente con id {cliente_id} no encontrado'

    if vendedor_id is not None and vendedor_id != "":
        if not Vendedor.query.get(vendedor_id):
            errors['vendedor_id'] = f'Vendedor con id {vendedor_id} no encontrado'

    if plan_comision_id is not None and plan_comision_id != "":
        if not TipoComision.query.get(plan_comision_id):
            errors['plan_comision_id'] = f'Plan de comisión con id {plan_comision_id} no encontrado'

    if errors:
        return jsonify({'errors': errors}), 400

    fecha_val = datetime.utcnow().date()

    # Load lote and related entities
    lote_obj = Lote.query.get(lote_id)
    manzana_obj = None
    fraccion_obj = None
    if lote_obj:
        try:
            manzana_obj = Manzana.query.get(lote_obj.manzana_id)
            if manzana_obj:
                fraccion_obj = Fraccion.query.get(manzana_obj.fraccion_id)
        except Exception:
            pass

    if lote_obj and hasattr(lote_obj, 'manzana') and lote_obj.manzana is not None:
        manzana_obj = lote_obj.manzana

    if manzana_obj and hasattr(manzana_obj, 'fraccion') and manzana_obj.fraccion is not None:
        fraccion_obj = manzana_obj.fraccion

    # Determinar el número de venta basado en el estado del lote
    # Si está "Libre" -> número 0 (primera venta)
    # Si está "Recuperado" -> contar ventas anteriores para obtener el número
    suffix = 0
    try:
        lote_estado = getattr(lote_obj, 'estado', None)
        if lote_estado:
            estado_lower = str(lote_estado).lower()
            if estado_lower == 'libre':
                # Primera venta del lote
                suffix = 0
            elif estado_lower == 'recuperado':
                # Contar todas las ventas anteriores de este lote
                total_ventas_anteriores = Venta.query.filter_by(lote_id=lote_id).count()
                suffix = total_ventas_anteriores
            else:
                # Para otros estados, buscar el máximo número usado
                suffix = 0
    except Exception:
        suffix = 0

    fr_num = (fraccion_obj.numero if fraccion_obj and hasattr(fraccion_obj, 'numero') else None)
    manz_num = (manzana_obj.numero if manzana_obj and hasattr(manzana_obj, 'numero') else None)
    lote_num = (lote_obj.numero if lote_obj and hasattr(lote_obj, 'numero') else None)

    numero_venta_str = ''
    if fr_num is not None and manz_num is not None and lote_num is not None:
        numero_venta_str = f"{fr_num}-{manz_num}-{lote_num}-{suffix}"
    else:
        numero_venta_str = data.get('numero_venta') or ''

    # Ensure unique numero_venta
    try:
        exists = Venta.query.filter_by(numero_venta=numero_venta_str).first()
        if exists and fr_num is not None and manz_num is not None and lote_num is not None:
            base_prefix = f"{fr_num}-{manz_num}-{lote_num}-"
            similares = Venta.query.filter(Venta.numero_venta.like(f"{base_prefix}%")).all()
            max_suffix = 0
            for s in similares:
                try:
                    part = str(s.numero_venta).split("-")[-1]
                    n = int(part)
                    if n > max_suffix:
                        max_suffix = n
                except Exception:
                    continue
            suffix = max_suffix + 1
            numero_venta_str = f"{fr_num}-{manz_num}-{lote_num}-{suffix}"
        else:
            counter = 1
            original = numero_venta_str or 'venta'
            while Venta.query.filter_by(numero_venta=numero_venta_str).first():
                numero_venta_str = f"{original}-{counter}"
                counter += 1
    except Exception:
        pass

    # Determine precio
    precio = data.get('precio')
    try:
        precio = float(precio) if precio is not None else None
    except Exception:
        precio = None
    if not precio or precio <= 0:
        precio = lote_obj.precio if lote_obj and getattr(lote_obj, 'precio', None) else 0

    # Obtener datos del plan de pagos
    cantidad_cuotas = data.get('cantidad_cuotas', 1)
    dia_vencimiento = data.get('dia_vencimiento', 1)
    
    # Parsear fecha de inicio
    try:
        fecha_inicio = datetime.fromisoformat(data.get('fecha_inicio', str(fecha_val))).date()
    except Exception:
        fecha_inicio = fecha_val

    venta = Venta(
        numero_venta=numero_venta_str,
        fecha=fecha_val,
        lote_id=lote_id,
        cliente_id=cliente_id,
        vendedor_id=vendedor_id,
        precio=precio,
        descuento_porcentaje=data.get('descuento_porcentaje', 0),
        iva_porcentaje=data.get('iva_porcentaje', 10),
        forma_pago=data.get('forma_pago', 'Credito'),
        plan_comision_id=plan_comision_id,
        comision_porcentaje=data.get('comision_porcentaje'),
        tipo_libreta=data.get('tipo_libreta', 'Individual'),
        cobrar_interes=data.get('cobrar_interes', False),
        porcentaje_interes=data.get('porcentaje_interes', 0),
        iva_interes=data.get('iva_interes', False),
        cantidad_cuotas=cantidad_cuotas,
        fecha_inicio=fecha_inicio,
        dia_vencimiento=dia_vencimiento,
        usuario_registra_id=current_user.id,
        estado=data.get('estado', 'Vendido'),
        cuotas_comision=data.get('cuotas_comision')
    )

    descuento = (venta.precio or 0) * ((venta.descuento_porcentaje or 0) / 100)
    base = (venta.precio or 0) - descuento

    # Intereses totales sobre la base
    porcentaje_interes = float(venta.porcentaje_interes or 0)
    total_interes = base * (porcentaje_interes / 100)

    # IVA sobre intereses (opcional)
    total_iva_sobre_interes = 0
    try:
        if venta.iva_interes:
            total_iva_sobre_interes = total_interes * ((venta.iva_porcentaje or 0) / 100)
    except Exception:
        total_iva_sobre_interes = 0

    venta.precio_neto = base + total_interes + (total_iva_sobre_interes or 0)

    # Calcular importe comisión (sobre el precio neto)
    if venta.comision_porcentaje:
        venta.importe_comision = venta.precio_neto * (venta.comision_porcentaje / 100)

    db.session.add(venta)
    db.session.flush()

    # Verificar que no existan cuotas previas para esta venta (seguridad adicional)
    # Esto no debería pasar, pero por si acaso
    existing_cuotas = Cuota.query.filter_by(venta_id=venta.id).all()
    if existing_cuotas:
        for c in existing_cuotas:
            db.session.delete(c)
        db.session.flush()

    import calendar
    
    for i in range(1, cantidad_cuotas + 1):
        # Calcular fecha de vencimiento
        # La primera cuota vence en el mes siguiente a la fecha de inicio
        mes_objetivo = fecha_inicio.month + i
        ano_objetivo = fecha_inicio.year
        
        # Ajustar año si el mes supera 12
        while mes_objetivo > 12:
            mes_objetivo -= 12
            ano_objetivo += 1
        
        # Obtener el último día del mes objetivo
        ultimo_dia_mes = calendar.monthrange(ano_objetivo, mes_objetivo)[1]
        
        # Usar el día de vencimiento o el último día del mes si es menor
        dia_real = min(dia_vencimiento, ultimo_dia_mes)
        
        try:
            fecha_vence = datetime(ano_objetivo, mes_objetivo, dia_real).date()
        except ValueError:
            # Fallback al día 28 si algo falla
            fecha_vence = datetime(ano_objetivo, mes_objetivo, 28).date()

        # Distribuir monto entre cuotas
        capital = (base) / cantidad_cuotas if cantidad_cuotas else 0
        interes = (total_interes) / cantidad_cuotas if cantidad_cuotas else 0
        if venta.iva_interes:
            iva = interes * ((venta.iva_porcentaje or 0) / 100)
        else:
            iva = capital * ((venta.iva_porcentaje or 0) / 100)

        total_cuota = capital + interes + iva

        cuota = Cuota(
            venta_id=venta.id,
            numero_cuota=i,
            fecha_vencimiento=fecha_vence,
            capital=capital,
            interes=interes,
            iva=iva,
            total=total_cuota,
            estado='Pendiente',
            saldo=total_cuota
        )
        db.session.add(cuota)

    # Mark lote as vendido
    try:
        if lote_obj:
            lote_obj.estado = 'Vendido'  # Actualizar el estado del lote a 'Vendido' cuando se crea la venta
            db.session.add(lote_obj)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'Error al guardar la venta o actualizar estado de lote', 'detail': str(e)}), 500

    venta_dict = venta.to_dict()
    # attach nested cliente
    if venta.cliente:
        venta_dict['cliente'] = venta.cliente.to_dict()
        venta_dict['cliente_nombre'] = f"{venta.cliente.nombre} {venta.cliente.apellido}"
    else:
        venta_dict['cliente'] = None
        venta_dict['cliente_nombre'] = None
    # attach nested vendedor
    if venta.vendedor:
        venta_dict['vendedor'] = venta.vendedor.to_dict()
        venta_dict['vendedor_nombre'] = venta.vendedor.nombre
    else:
        venta_dict['vendedor'] = None
        venta_dict['vendedor_nombre'] = None
    # fecha and display
    try:
        venta_dict['fecha'] = venta.fecha.isoformat()
    except Exception:
        venta_dict['fecha'] = None
    venta_dict['fecha_display'] = venta_dict.get('fecha')
    venta_dict['cantidad_cuotas'] = cantidad_cuotas

    return jsonify(venta_dict), 201


@ventas_bp.route('/<int:id>', methods=['GET'])
@token_required
def get_venta(current_user, id):
    """GET /api/ventas/<id> - Obtiene detalles de venta"""
    venta = Venta.query.get_or_404(id)
    venta_data = venta.to_dict()
    venta_data['cuotas'] = [c.to_dict() for c in venta.cuotas]
    
    # Incluir información del lote
    if venta.lote:
        venta_data['lote'] = venta.lote.to_dict()
    
    # Incluir información del cliente
    if venta.cliente:
        venta_data['cliente'] = venta.cliente.to_dict()
    
    # Incluir información del vendedor
    if venta.vendedor:
        venta_data['vendedor'] = venta.vendedor.to_dict()
    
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
def get_lote_por_ubicacion(current_user, fraccion_id, manzana, lote):
    """GET /api/ventas/lote/<fraccion_id>/<manzana>/<lote> - Obtiene lote por ubicación"""
    manzana_obj = Manzana.query.filter_by(fraccion_id=fraccion_id, numero=manzana).first()
    if not manzana_obj:
        return jsonify({'error': 'Manzana no encontrada'}), 404

    lote_obj = Lote.query.filter_by(manzana_id=manzana_obj.id, id=lote).first()
    if not lote_obj:
        return jsonify({'error': 'Lote no encontrado'}), 404

    return jsonify(lote_obj.to_dict()), 200


@ventas_bp.route('/lote/<int:lote_id>/historial', methods=['GET'])
@token_required
def get_historial_lote(current_user, lote_id):
    """GET /api/ventas/lote/<lote_id>/historial - Obtiene historial de ventas de un lote"""
    lote = Lote.query.get_or_404(lote_id)
    
    # Buscar todas las ventas asociadas a este lote
    ventas = Venta.query.filter_by(lote_id=lote_id).order_by(Venta.fecha.desc()).all()
    
    historial = []
    for venta in ventas:
        venta_info = {
            'id': venta.id,
            'numero_venta': venta.numero_venta,
            'fecha': venta.fecha.isoformat() if venta.fecha else None,
            'estado': venta.estado,
            'precio': venta.precio,
            'precio_neto': venta.precio_neto,
            'cliente_id': venta.cliente_id,
            'cliente_nombre': None,
            'cliente': None,
            'vendedor_nombre': None,
        }
        
        # Agregar info del cliente (dueño anterior)
        if venta.cliente:
            venta_info['cliente'] = venta.cliente.to_dict()
            venta_info['cliente_nombre'] = f"{venta.cliente.nombre} {venta.cliente.apellido}"
        
        # Agregar info del vendedor
        if venta.vendedor:
            venta_info['vendedor_nombre'] = venta.vendedor.nombre
        
        historial.append(venta_info)
    
    # Contar ventas recuperadas (las que no están en estado "Vendido" activo)
    ventas_recuperadas = Venta.query.filter_by(lote_id=lote_id, estado='Recuperado').count()
    
    # Contar todas las ventas realizadas en este lote
    total_ventas = len(ventas)
    
    # Determinar el próximo número de venta basado en el estado del lote
    proximo_numero_venta = 0
    if lote.estado and lote.estado.lower() == 'libre':
        proximo_numero_venta = 0
    elif lote.estado and lote.estado.lower() == 'recuperado':
        # El próximo número es la cantidad de ventas anteriores
        proximo_numero_venta = total_ventas
    
    return jsonify({
        'lote': lote.to_dict(),
        'historial': historial,
        'total_ventas': total_ventas,
        'ventas_recuperadas': ventas_recuperadas,
        'proximo_numero_venta': proximo_numero_venta
    }), 200
