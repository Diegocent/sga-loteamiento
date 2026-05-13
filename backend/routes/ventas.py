from flask import Blueprint, request, jsonify
from models import db, Venta, Cuota, Cliente, Lote, Manzana, Fraccion, Vendedor, TipoComision, Usuario, HistorialVenta, ConfiguracionSistema
from auth import token_required
from utils.permisos import permiso_required
from utils.iva_cuotas import iva_linea_70_30
from datetime import datetime, timedelta, date
import json

ventas_bp = Blueprint('ventas', __name__, url_prefix='/api/ventas')

@ventas_bp.route('', methods=['GET'])
@permiso_required('ventas', 'listar')
def get_ventas(current_user):
    """GET /api/ventas - Lista todas las ventas"""
    # Ordenar por ID descendente (mayor a menor, más reciente primero)
    ventas = Venta.query.order_by(Venta.id.desc()).all()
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
@permiso_required('ventas', 'agregar')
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

    # Lote con operación totalmente saldada (como "finalizado" en catálogos) no admite nueva venta
    lote_obj = Lote.query.get(lote_id)
    if lote_obj:
        le = (lote_obj.estado or "").strip().lower()
        if le == "finalizado":
            return jsonify(
                {
                    "errors": {
                        "lote_id": "El lote está finalizado (venta saldada). No se puede registrar una nueva venta.",
                    }
                }
            ), 400
        from routes.cobranzas import _saldo_pendiente_operacion_venta

        for v in (
            Venta.query.filter_by(lote_id=lote_id)
            .order_by(Venta.fecha.desc(), Venta.id.desc())
            .all()
        ):
            vest = (v.estado or "").strip().lower()
            if vest in ("cancelado", "cancelada", "anulado", "anulada", "inactiva"):
                continue
            if vest in ("vendido", "activo"):
                try:
                    saldo = _saldo_pendiente_operacion_venta(int(v.id))
                except Exception:
                    saldo = None
                if saldo is not None and float(saldo) <= 0.01:
                    return jsonify(
                        {
                            "errors": {
                                "lote_id": "Este lote tiene la venta saldada (sin saldo pendiente). No se puede registrar una nueva venta.",
                            }
                        }
                    ), 400
            break

    fecha_val = datetime.utcnow().date()

    # Relaciones del lote (lote_obj ya cargado arriba)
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
    dia_vencimiento = data.get('dia_vencimiento', 10)

    # Permitir que el frontend envíe el detalle de cuotas ya calculado
    cuotas_payload = data.get('cuotas') or data.get('cuotas_preview')
    cuotas_desde_front = []
    # Helper local para parsear fechas ISO (sin depender de dateutil)
    def _parse_fecha(valor, default_date):
        if not valor:
            return default_date
        if isinstance(valor, datetime):
            return valor.date()
        if isinstance(valor, str):
            try:
                return datetime.fromisoformat(valor).date()
            except Exception:
                pass
        return default_date

    if isinstance(cuotas_payload, list) and cuotas_payload:
        for idx, cuota_data in enumerate(cuotas_payload, start=1):
            if not isinstance(cuota_data, dict):
                continue
            numero_cuota = cuota_data.get('numero_cuota') or idx
            fecha_venc = _parse_fecha(cuota_data.get('fecha_vencimiento'), fecha_val)
            try:
                capital_val = float(cuota_data.get('capital') or 0)
            except Exception:
                capital_val = 0
            try:
                interes_val = float(cuota_data.get('interes') or 0)
            except Exception:
                interes_val = 0
            try:
                iva_val = float(cuota_data.get('iva') or 0)
            except Exception:
                iva_val = 0
            total_val = capital_val + interes_val + iva_val
            try:
                total_val = float(cuota_data.get('total') or total_val)
            except Exception:
                total_val = capital_val + interes_val + iva_val

            cuotas_desde_front.append({
                'numero_cuota': int(numero_cuota),
                'fecha_vencimiento': fecha_venc,
                'capital': capital_val,
                'interes': interes_val,
                'iva': iva_val,
                'total': total_val,
                'saldo': float(cuota_data.get('saldo') or total_val)
            })

        if cuotas_desde_front:
            cantidad_cuotas = len(cuotas_desde_front)
    
    # Parsear fecha de inicio
    try:
        fecha_inicio = datetime.fromisoformat(data.get('fecha_inicio', str(fecha_val))).date()
    except Exception:
        fecha_inicio = fecha_val

    # Generar número de contrato al crear la venta
    numero_contrato = None
    try:
        from routes.configuracion import _get_config
        numero_actual_config = _get_config('numero_contrato_actual', '0000001')
        formato = _get_config('formato_numeracion_contrato', '0000000')
        reiniciar_anual = _get_config('reiniciar_anual_contrato', 'false').lower() == 'true'
        
        try:
            numero_secuencial = int(numero_actual_config)
            
            # Verificar si hay que reiniciar (cambio de año)
            if reiniciar_anual:
                ultimo_uso = _get_config('ultimo_uso_contrato', '')
                año_actual = datetime.now().year
                if ultimo_uso and ultimo_uso != str(año_actual):
                    numero_secuencial = 1
                else:
                    numero_secuencial += 1
            else:
                numero_secuencial += 1
            
            # Formatear con ceros a la izquierda (basado en el formato)
            if formato and len(formato) > 0:
                num_ceros = len(formato) - len(str(numero_secuencial))
                numero_contrato = '0' * max(0, num_ceros) + str(numero_secuencial)
            else:
                numero_contrato = str(numero_secuencial).zfill(7)
            
            # Actualizar configuración
            from routes.configuracion import _set_config
            _set_config('numero_contrato_actual', numero_contrato, 'string', 'Número de contrato actual')
            if reiniciar_anual:
                _set_config('ultimo_uso_contrato', str(año_actual), 'string', 'Año del último uso de contrato')
        except Exception as e:
            # Si hay error, usar un número por defecto
            numero_contrato = f"CT-{datetime.now().strftime('%Y%m%d')}-{venta.id if 'venta' in locals() else '000'}"
    except Exception as e:
        # Si no se puede generar, dejar None y se asignará después
        numero_contrato = None

    fecha_primer_refuerzo = None
    try:
        fpr = data.get('fecha_primer_refuerzo')
        if fpr:
            fecha_primer_refuerzo = datetime.fromisoformat(str(fpr)).date()
    except Exception:
        fecha_primer_refuerzo = None

    venta = Venta(
        numero_venta=numero_venta_str,
        fecha=fecha_val,
        lote_id=lote_id,
        cliente_id=cliente_id,
        vendedor_id=vendedor_id,
        precio=precio,
        descuento_porcentaje=data.get('descuento_porcentaje', 0),  # Mantener para compatibilidad
        descuento_monto=data.get('descuento_monto', data.get('descuento', 0)),  # Nuevo campo para monto
        anticipo=0,  # Deprecado: se usa solo monto_entrega (entrega inicial)
        refuerzo=data.get('refuerzo', 0),  # Monto de refuerzo anual (se paga a fin de año; Refuerzo 1, 2, 3...)
        cantidad_refuerzos=int(data.get('cantidad_refuerzos', 0) or 0),  # Número de refuerzos; capital a cuotas = total - entrega - (refuerzo * cantidad_refuerzos)
        monto_entrega=float(data.get('monto_entrega', 0) or 0),  # Monto de entrega; se descuenta del total y se cobra antes de cuota 1
        iva_porcentaje=data.get('iva_porcentaje', 5),  # Por defecto 5%
        forma_pago=data.get('forma_pago', 'Credito'),
        plan_comision_id=plan_comision_id,
        comision_porcentaje=data.get('comision_porcentaje'),
        tipo_libreta=data.get('tipo_libreta', 'Individual'),
        cobrar_interes=True,
        porcentaje_interes=float(data.get('porcentaje_interes', 0) or 0),
        iva_interes=data.get('iva_interes', True),
        cantidad_cuotas=cantidad_cuotas,
        fecha_inicio=fecha_inicio,
        fecha_primer_refuerzo=fecha_primer_refuerzo,
        dia_vencimiento=dia_vencimiento,
        usuario_registra_id=current_user.id,
        estado=data.get('estado', 'Vendido'),
        cuotas_comision=data.get('cuotas_comision'),
        numero_contrato=numero_contrato
    )

    # Sincronizar la cantidad de cuotas final con el modelo de venta
    try:
        venta.cantidad_cuotas = int(cantidad_cuotas)
    except Exception:
        venta.cantidad_cuotas = cantidad_cuotas

    # Descuento ahora es monto directo (no porcentaje)
    descuento = venta.descuento_monto or (venta.descuento_porcentaje or 0)  # Usar monto si existe, sino porcentaje (compatibilidad)

    # Precio total acordado (incluye IVA en el negocio): no se "saca" IVA del precio ni se suma IVA al total de venta.
    # IVA en plan de pagos / facturación: sobre el 30% del monto; 5% => /21; 10% => /11. IVA sobre interés moratorio => interés/10 (aparte).
    try:
        precio_venta = float(venta.precio or 0)
        iva_porcentaje_raw = float(venta.iva_porcentaje or 5)
        if iva_porcentaje_raw < 0 or iva_porcentaje_raw > 100:
            iva_porcentaje_raw = 5
        iva_porcentaje_venta = iva_porcentaje_raw / 100.0
        total_venta = max(0.0, precio_venta - float(descuento or 0))
        # Base para repartir en cuotas (capital + IVA desglosado por línea)
        base = total_venta
        monto_ent = float(getattr(venta, 'monto_entrega', 0) or 0)
        refuerzo = float(venta.refuerzo or 0)
        # Entrega/refuerzo: misma regla que cada cuota (5% => IVA = (30% del monto) / 21)
        iva_anticipo = iva_linea_70_30(monto_ent, iva_porcentaje_raw) if monto_ent > 0 else 0
        iva_refuerzo = iva_linea_70_30(refuerzo, iva_porcentaje_raw) if refuerzo > 0 else 0
    except Exception as e:
        import logging
        logging.error(f"Error calculando totales en venta: {e}")
        total_venta = max(0.0, float(venta.precio or 0) - float(descuento or 0))
        base = total_venta
        monto_ent = float(getattr(venta, 'monto_entrega', 0) or 0)
        refuerzo = float(venta.refuerzo or 0)
        iva_anticipo = iva_linea_70_30(monto_ent, 5) if monto_ent > 0 else 0
        iva_refuerzo = iva_linea_70_30(refuerzo, 5) if refuerzo > 0 else 0

    # NOTA: Los intereses son MORATORIOS (solo se cobran cuando una cuota está vencida)
    # No se incluyen en el precio neto de la venta, solo se calculan al momento de cobrar una cuota vencida
    # El porcentaje_interes se guarda en la venta para usarlo cuando se cobre una cuota vencida

    # Total refuerzo = refuerzo anual × cantidad de refuerzos (descuenta del capital a cuotas)
    cantidad_refuerzos = int(getattr(venta, 'cantidad_refuerzos', 0) or 0)
    monto_entrega = float(getattr(venta, 'monto_entrega', 0) or 0)
    total_refuerzos = refuerzo * cantidad_refuerzos if cantidad_refuerzos > 0 else 0

    # Si el frontend envía el detalle de cuotas usamos esos totales
    if cuotas_desde_front:
        # Las cuotas ya vienen calculadas sobre (total - entrega - total_refuerzos)
        # Precio neto = entrega + total refuerzos + suma de cuotas
        venta.precio_neto = monto_entrega + total_refuerzos + sum(c['total'] for c in cuotas_desde_front)
    else:
        # Se generarán cuotas abajo; precio_neto se fija después de generarlas
        pass

    db.session.add(venta)
    db.session.flush()
    
    # Generar número de contrato después del flush para tener el ID de la venta
    try:
        from routes.configuracion import _get_config, _set_config
        numero_actual_config = _get_config('numero_contrato_actual', '0000001')
        formato = _get_config('formato_numeracion_contrato', '0000000')
        reiniciar_anual = _get_config('reiniciar_anual_contrato', 'false').lower() == 'true'
        
        try:
            numero_secuencial = int(numero_actual_config)
            
            # Verificar si hay que reiniciar (cambio de año)
            año_actual = datetime.now().year
            if reiniciar_anual:
                ultimo_uso = _get_config('ultimo_uso_contrato', '')
                if ultimo_uso and ultimo_uso != str(año_actual):
                    numero_secuencial = 1
                else:
                    numero_secuencial += 1
            else:
                numero_secuencial += 1
            
            # Formatear con ceros a la izquierda (basado en el formato)
            if formato and len(formato) > 0:
                num_ceros = len(formato) - len(str(numero_secuencial))
                numero_contrato = '0' * max(0, num_ceros) + str(numero_secuencial)
            else:
                numero_contrato = str(numero_secuencial).zfill(7)
            
            # Asignar el número de contrato a la venta
            venta.numero_contrato = numero_contrato
            
            # Actualizar configuración
            _set_config('numero_contrato_actual', numero_contrato, 'string', 'Número de contrato actual')
            if reiniciar_anual:
                _set_config('ultimo_uso_contrato', str(año_actual), 'string', 'Año del último uso de contrato')
        except Exception as e:
            # Si hay error, usar un número por defecto basado en el ID de la venta
            numero_contrato = f"CT-{datetime.now().strftime('%Y%m%d')}-{str(venta.id).zfill(3)}"
            venta.numero_contrato = numero_contrato
    except Exception as e:
        # Si no se puede generar, usar un número por defecto
        numero_contrato = f"CT-{datetime.now().strftime('%Y%m%d')}-{str(venta.id).zfill(3)}"
        venta.numero_contrato = numero_contrato

    # Verificar que no existan cuotas previas para esta venta (seguridad adicional)
    # Esto no debería pasar, pero por si acaso
    existing_cuotas = Cuota.query.filter_by(venta_id=venta.id).all()
    if existing_cuotas:
        for c in existing_cuotas:
            db.session.delete(c)
        db.session.flush()

    import calendar
    
    if cuotas_desde_front:
        # Verificar que no haya números de cuota duplicados antes de crear
        numeros_cuota = [c['numero_cuota'] for c in cuotas_desde_front]
        if len(numeros_cuota) != len(set(numeros_cuota)):
            return jsonify({'error': 'Hay números de cuota duplicados en las cuotas enviadas'}), 400
        
        for cuota_data in cuotas_desde_front:
            # Verificar que no exista ya una cuota con este número para esta venta
            cuota_existente = Cuota.query.filter_by(
                venta_id=venta.id,
                numero_cuota=cuota_data['numero_cuota']
            ).first()
            
            if cuota_existente:
                # Si ya existe, eliminarla antes de crear la nueva
                db.session.delete(cuota_existente)
                db.session.flush()
            
            # Asegurar que el saldo se inicialice correctamente
            saldo_inicial = cuota_data.get('saldo')
            if saldo_inicial is None:
                saldo_inicial = cuota_data.get('total', 0)
            
            cuota = Cuota(
                venta_id=venta.id,
                numero_cuota=cuota_data['numero_cuota'],
                fecha_vencimiento=cuota_data['fecha_vencimiento'],
                capital=cuota_data['capital'],
                interes=cuota_data['interes'],
                iva=cuota_data['iva'],
                total=cuota_data['total'],
                estado='Pendiente',
                saldo=saldo_inicial
            )
            db.session.add(cuota)
    else:
        suma_cuotas = 0.0
        if cantidad_cuotas == 0:
            # Venta al contado: total = precio acordado menos descuento (sin sumar IVA desglosado)
            venta.precio_neto = total_venta
        else:
            # Misma regla que frontend (planPagosCuotas.generarCuotasPlan):
            # primera cuota en el mes de fecha inicio; si día venc. < día inicio, la 1.ª es la fecha inicio exacta.
            try:
                dia_v = int(dia_vencimiento)
            except Exception:
                dia_v = 10
            if dia_v < 1 or dia_v > 31:
                dia_v = 10
            dia_inicio = fecha_inicio.day
            primera_es_fecha_inicio = dia_v < dia_inicio

            for i in range(1, cantidad_cuotas + 1):
                # Verificar que no exista ya una cuota con este número para esta venta
                cuota_existente = Cuota.query.filter_by(
                    venta_id=venta.id,
                    numero_cuota=i
                ).first()
                if cuota_existente:
                    db.session.delete(cuota_existente)
                    db.session.flush()
                # Calcular fecha de vencimiento
                if primera_es_fecha_inicio and i == 1:
                    fecha_vence = fecha_inicio
                else:
                    mes_objetivo = fecha_inicio.month + (i - 1)
                    ano_objetivo = fecha_inicio.year
                    while mes_objetivo > 12:
                        mes_objetivo -= 12
                        ano_objetivo += 1
                    ultimo_dia_mes = calendar.monthrange(ano_objetivo, mes_objetivo)[1]
                    dia_real = min(dia_v, ultimo_dia_mes)
                    try:
                        fecha_vence = datetime(ano_objetivo, mes_objetivo, dia_real).date()
                    except ValueError:
                        fecha_vence = datetime(ano_objetivo, mes_objetivo, 28).date()
                base_para_cuotas = base - monto_entrega - total_refuerzos
                if base_para_cuotas < 0:
                    base_para_cuotas = 0
                total_por_cuota = (base_para_cuotas / cantidad_cuotas) if cantidad_cuotas else 0
                interes = 0
                iva_pct_val = float(venta.iva_porcentaje or 5)
                iva = iva_linea_70_30(total_por_cuota, iva_pct_val)
                capital = total_por_cuota - iva
                total_cuota = total_por_cuota
                # Siempre Pendiente: "vencida" se infiere por fecha_vencimiento < hoy en reportes/dashboard, sin mutar estado.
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
                suma_cuotas += total_cuota
            venta.precio_neto = monto_entrega + total_refuerzos + suma_cuotas

    # Comisión: al contado = % sobre precio_neto. A crédito no se acumula aquí el total (depende de cuotas_comision / cobros).
    pct_com = float(venta.comision_porcentaje or 0)
    if pct_com:
        forma = (venta.forma_pago or 'Credito')
        cuotas_n = int(venta.cantidad_cuotas or 0)
        es_contado = forma == 'Contado' or cuotas_n == 0
        neto = float(venta.precio_neto or 0)
        venta.importe_comision = (neto * (pct_com / 100.0)) if es_contado else 0.0
    else:
        venta.importe_comision = 0.0

    # Obtener y asignar número de factura
    try:
        config_factura = ConfiguracionSistema.query.filter_by(clave='numero_factura_actual').first()
        if config_factura:
            numero_factura = config_factura.valor
            # Obtener siguiente número
            partes = numero_factura.split('-')
            if len(partes) >= 3:
                try:
                    numero_secuencial = int(partes[-1])
                    reiniciar_anual = ConfiguracionSistema.query.filter_by(clave='reiniciar_anual').first()
                    año_actual = datetime.now().year
                    if reiniciar_anual and reiniciar_anual.valor.lower() == 'true':
                        ultimo_uso = ConfiguracionSistema.query.filter_by(clave='ultimo_uso_factura').first()
                        if ultimo_uso and ultimo_uso.valor != str(año_actual):
                            numero_secuencial = 1
                        else:
                            numero_secuencial += 1
                    else:
                        numero_secuencial += 1
                    
                    partes[-1] = str(numero_secuencial).zfill(7)
                    siguiente_numero = '-'.join(partes)
                    venta.numero_factura = siguiente_numero
                    
                    # Actualizar configuración
                    config_factura.valor = siguiente_numero
                    config_ultimo_uso = ConfiguracionSistema.query.filter_by(clave='ultimo_uso_factura').first()
                    if config_ultimo_uso:
                        config_ultimo_uso.valor = str(año_actual)
                    else:
                        config_ultimo_uso = ConfiguracionSistema(
                            clave='ultimo_uso_factura',
                            valor=str(año_actual),
                            tipo='string',
                            descripcion='Año del último uso de factura'
                        )
                        db.session.add(config_ultimo_uso)
                except Exception:
                    pass
    except Exception:
        pass

    # Marcar ventas anteriores del mismo lote como Inactiva
    # Esto debe ejecutarse después del flush para que venta.id esté disponible
    try:
        ventas_anteriores = Venta.query.filter(
            Venta.lote_id == lote_id,
            Venta.id != venta.id,  # Excluir la venta actual
            Venta.estado.in_(['Vendido', 'Activo'])
        ).all()
        for venta_anterior in ventas_anteriores:
            venta_anterior.estado = 'Inactiva'
            db.session.add(venta_anterior)
    except Exception:
        pass  # Si hay error, continuar con el proceso
    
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
@permiso_required('ventas', 'ver')
def get_venta(current_user, id):
    """GET /api/ventas/<id> - Obtiene detalles de venta"""
    venta = Venta.query.get_or_404(id)
    venta_data = venta.to_dict()
    venta_data['cuotas'] = [c.to_dict() for c in venta.cuotas]
    
    # Incluir información del lote
    if venta.lote:
        lote_dict = venta.lote.to_dict()
        venta_data['lote'] = lote_dict
        
        # Incluir información completa de la fracción desde el lote
        if venta.lote.manzana and venta.lote.manzana.fraccion:
            fraccion_obj = venta.lote.manzana.fraccion
            lote_dict['fraccion_nombre'] = fraccion_obj.nombre or str(fraccion_obj.numero)
            lote_dict['fraccion'] = fraccion_obj.numero
            lote_dict['distrito'] = fraccion_obj.distrito
            lote_dict['numero_finca'] = fraccion_obj.numero_finca
            lote_dict['resolucion_municipal'] = fraccion_obj.resolucion_municipal
            lote_dict['fecha_resolucion'] = fraccion_obj.fecha_resolucion.isoformat() if fraccion_obj.fecha_resolucion else None
            
            # También agregar fracción directamente en venta_data para facilitar acceso
            venta_data['fraccion'] = {
                'id': fraccion_obj.id,
                'numero': fraccion_obj.numero,
                'nombre': fraccion_obj.nombre,
                'distrito': fraccion_obj.distrito,
                'numero_finca': fraccion_obj.numero_finca,
                'resolucion_municipal': fraccion_obj.resolucion_municipal,
                'fecha_resolucion': fraccion_obj.fecha_resolucion.isoformat() if fraccion_obj.fecha_resolucion else None
            }
    
    # Incluir información del cliente
    if venta.cliente:
        venta_data['cliente'] = venta.cliente.to_dict()
    
    # Incluir información del vendedor
    if venta.vendedor:
        venta_data['vendedor'] = venta.vendedor.to_dict()
    
    return jsonify(venta_data), 200

@ventas_bp.route('/<int:id>', methods=['PUT'])
@permiso_required('ventas', 'editar')
def update_venta(current_user, id):
    """PUT /api/ventas/<id> - Actualiza venta"""
    venta = Venta.query.get_or_404(id)
    data = request.get_json()
    
    # Si se cambia el cliente, registrar en historial
    nuevo_cliente_id = data.get('cliente_id')
    if nuevo_cliente_id and nuevo_cliente_id != venta.cliente_id:
        historial = HistorialVenta(
            venta_id=venta.id,
            cliente_id_anterior=venta.cliente_id,
            cliente_id_nuevo=nuevo_cliente_id,
            usuario_cambio_id=current_user.id,
            motivo=data.get('motivo_cambio_cliente'),
            observaciones=data.get('observaciones_cambio_cliente')
        )
        db.session.add(historial)
    
    # Actualizar campos permitidos (anticipo deprecado: se usa monto_entrega)
    campos_permitidos = [
        'cliente_id', 'vendedor_id', 'precio', 'descuento_porcentaje', 'descuento_monto', 'refuerzo', 'cantidad_refuerzos',
        'monto_entrega', 'iva_porcentaje', 'precio_neto', 'forma_pago', 'plan_comision_id',
        'comision_porcentaje', 'importe_comision', 'cuotas_comision',
        'tipo_libreta', 'cobrar_interes', 'porcentaje_interes', 'iva_interes',
        'cantidad_cuotas', 'dia_vencimiento', 'estado', 'fecha_primer_refuerzo',
        'numero_factura', 'numero_contrato', 'fecha_entrega', 'monto_entrega'
    ]
    
    for key in campos_permitidos:
        if key == 'fecha_entrega':
            continue  # Se maneja abajo
        if key in data and hasattr(venta, key):
            setattr(venta, key, data[key])
    
    # Manejar fecha_inicio por separado para convertir string a date
    if 'fecha_inicio' in data:
        try:
            if isinstance(data['fecha_inicio'], str):
                fecha_inicio = datetime.fromisoformat(data['fecha_inicio']).date()
            elif isinstance(data['fecha_inicio'], date):
                fecha_inicio = data['fecha_inicio']
            else:
                fecha_inicio = None
            if fecha_inicio:
                venta.fecha_inicio = fecha_inicio
        except Exception:
            pass
    
    # Manejar fecha_entrega (entrega como parte de la venta; permite imprimir factura)
    if 'fecha_entrega' in data:
        try:
            val = data['fecha_entrega']
            if val is None or val == '':
                venta.fecha_entrega = None
            elif isinstance(val, str):
                venta.fecha_entrega = datetime.fromisoformat(val.replace('Z', '')).date()
            elif isinstance(val, date):
                venta.fecha_entrega = val
        except Exception:
            pass

    if 'fecha_primer_refuerzo' in data:
        try:
            val = data['fecha_primer_refuerzo']
            if val is None or val == '':
                venta.fecha_primer_refuerzo = None
            elif isinstance(val, str):
                venta.fecha_primer_refuerzo = datetime.fromisoformat(val.replace('Z', '')).date()
            elif isinstance(val, date):
                venta.fecha_primer_refuerzo = val
        except Exception:
            pass
    
    db.session.commit()
    
    venta_dict = venta.to_dict()
    if venta.cliente:
        venta_dict['cliente'] = venta.cliente.to_dict()
    if venta.vendedor:
        venta_dict['vendedor'] = venta.vendedor.to_dict()
    if venta.lote:
        venta_dict['lote'] = venta.lote.to_dict()
    
    return jsonify(venta_dict), 200

@ventas_bp.route('/<int:id>', methods=['DELETE'])
@permiso_required('ventas', 'eliminar')
def delete_venta(current_user, id):
    """DELETE /api/ventas/<id> - Elimina venta"""
    venta = Venta.query.get_or_404(id)
    db.session.delete(venta)
    db.session.commit()
    return '', 204

@ventas_bp.route('/lote/<int:fraccion_id>/<int:manzana>/<int:lote>', methods=['GET'])
@permiso_required('ventas', 'ver')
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
@permiso_required('ventas', 'ver')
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

@ventas_bp.route('/<int:id>/historial', methods=['GET'])
@permiso_required('ventas', 'ver')
def get_historial_venta(current_user, id):
    """GET /api/ventas/<id>/historial - Obtiene historial de cambios de una venta"""
    venta = Venta.query.get_or_404(id)
    historial = HistorialVenta.query.filter_by(venta_id=id).order_by(HistorialVenta.fecha_cambio.desc()).all()
    
    return jsonify({
        'venta': venta.to_dict(),
        'historial_cambios': [h.to_dict() for h in historial]
    }), 200
