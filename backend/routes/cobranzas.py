from flask import Blueprint, request, jsonify
from models import db, Cobranza, Cuota, Venta, Cliente, CierreCaja, ConfiguracionSistema
from auth import token_required
from utils.permisos import permiso_required
from datetime import datetime, date
from sqlalchemy.orm import joinedload
import logging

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

def _obtener_siguiente_numero_factura():
    """Obtiene el siguiente número de factura de la configuración y lo actualiza"""
    try:
        # Obtener configuración actual
        config_factura = ConfiguracionSistema.query.filter_by(clave='numero_factura_actual').first()
        if not config_factura:
            # Si no existe, crear con valor por defecto
            numero_actual = '001-001-0000001'
            config_factura = ConfiguracionSistema(
                clave='numero_factura_actual',
                valor=numero_actual,
                tipo='string',
                descripcion='Número de factura actual'
            )
            db.session.add(config_factura)
            db.session.flush()
        else:
            numero_actual = config_factura.valor
        
        # Extraer el número secuencial (última parte)
        partes = numero_actual.split('-')
        if len(partes) >= 3:
            try:
                numero_secuencial = int(partes[-1])
                
                # Verificar si hay que reiniciar (cambio de año)
                config_reiniciar = ConfiguracionSistema.query.filter_by(clave='reiniciar_anual').first()
                reiniciar_anual = config_reiniciar and config_reiniciar.valor.lower() == 'true'
                
                if reiniciar_anual:
                    config_ultimo_uso = ConfiguracionSistema.query.filter_by(clave='ultimo_uso_factura').first()
                    año_actual = datetime.now().year
                    if config_ultimo_uso and config_ultimo_uso.valor != str(año_actual):
                        # Reiniciar a 1
                        numero_secuencial = 1
                    else:
                        numero_secuencial += 1
                else:
                    numero_secuencial += 1
                
                # Formatear con ceros a la izquierda
                partes[-1] = str(numero_secuencial).zfill(7)
                siguiente_numero = '-'.join(partes)
                
                # Actualizar configuración
                config_factura.valor = siguiente_numero
                if reiniciar_anual:
                    config_ultimo_uso = ConfiguracionSistema.query.filter_by(clave='ultimo_uso_factura').first()
                    if not config_ultimo_uso:
                        config_ultimo_uso = ConfiguracionSistema(
                            clave='ultimo_uso_factura',
                            valor=str(año_actual),
                            tipo='string',
                            descripcion='Año del último uso de factura'
                        )
                        db.session.add(config_ultimo_uso)
                    else:
                        config_ultimo_uso.valor = str(año_actual)
                
                db.session.add(config_factura)
                db.session.flush()
                
                return siguiente_numero
            except Exception as e:
                print(f"Error al generar número de factura: {e}")
                # Fallback: usar timestamp
                return datetime.utcnow().strftime("%Y%m%d%H%M%S%f")
        
        # Fallback si el formato no es el esperado
        return datetime.utcnow().strftime("%Y%m%d%H%M%S%f")
    except Exception as e:
        print(f"Error al obtener número de factura: {e}")
        # Fallback: usar timestamp
        return datetime.utcnow().strftime("%Y%m%d%H%M%S%f")

cobranzas_bp = Blueprint('cobranzas', __name__, url_prefix='/api/cobranzas')

@cobranzas_bp.route('', methods=['GET'])
@permiso_required('cobranzas', 'listar')
def get_cobranzas(current_user):
    """GET /api/cobranzas - Lista todas las cobranzas"""
    from models import Lote, Manzana, Fraccion
    
    cobranzas = (Cobranza.query
                 .options(joinedload(Cobranza.cuota).joinedload(Cuota.venta).joinedload(Venta.cliente))
                 .order_by(Cobranza.fecha_cobro.desc(), Cobranza.fecha_creacion.desc())
                 .all())
    resultado = []
    for cob in cobranzas:
        data = cob.to_dict()
        # Agregar estado de la cobranza
        data['estado_cobranza'] = 'Anulada' if cob.anulado else 'Finalizada'
        
        # Detectar si incluye un pago adelantado y agregar monto_adelantado
        concepto = data.get('concepto') or ''
        # Detectar si el concepto menciona pago adelantado
        if 'pago adelantado' in concepto.lower() or 'Incluye pago adelantado' in concepto:
            # Si el concepto menciona adelantado, calcular el monto adelantado
            # El monto adelantado está incluido en el subtotal y total_cobrado
            # Podemos calcularlo como: otros_cargos (donde lo guardamos) menos otros_cargos reales
            # Pero como no tenemos otros_cargos reales separados, usamos una aproximación:
            # Si el concepto contiene "Incluye pago adelantado", entonces otros_cargos contiene el adelantado
            # (asumiendo que no hay otros cargos reales, o que el adelantado se suma a otros_cargos)
            otros_cargos = cob.otros_cargos or 0
            # El monto adelantado está en otros_cargos cuando hay adelantado
            # (lo guardamos ahí cuando creamos la cobranza)
            data['monto_adelantado'] = otros_cargos
        else:
            data['monto_adelantado'] = 0
        
        if cob.cuota and cob.cuota.venta:
            venta = cob.cuota.venta
            data['venta_id'] = venta.id
            if venta.cliente:
                cliente = venta.cliente
                data['cliente_nombre'] = f"{cliente.nombre or ''} {cliente.apellido or ''}".strip()
                data['cliente_id'] = cliente.id
            
            # Agregar número de cuota al concepto si no hay concepto
            if cob.cuota:
                if not data.get('concepto') or data.get('concepto') == '':
                    data['concepto'] = f"Cuota {cob.cuota.numero_cuota}"
                data['cuota_numero'] = cob.cuota.numero_cuota
            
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
@permiso_required('cobranzas', 'agregar')
def create_cobranza(current_user):
    """POST /api/cobranzas - Registra nueva cobranza"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'No se recibieron datos'}), 400
        
        numero_recibo = data.get('numero_recibo') or _generar_numero_recibo()

        # Manejar cobrador_id: si es None o "oficina", guardar como None
        cobrador_id_raw = data.get('cobrador_id')
        if cobrador_id_raw is None or cobrador_id_raw == "oficina":
            cobrador_id_val = None
        else:
            try:
                cobrador_id_val = int(cobrador_id_raw)
            except (ValueError, TypeError):
                cobrador_id_val = None
        
        # Parsear fecha de forma segura
        try:
            fecha_cobro = datetime.fromisoformat(data.get('fecha_cobro', str(date.today()))).date()
        except (ValueError, TypeError, AttributeError):
            fecha_cobro = date.today()
        
        # Validar valores numéricos
        try:
            importe_cuota = float(data.get('importe_cuota') or 0)
        except (ValueError, TypeError):
            importe_cuota = 0
        
        try:
            iva_cobrado = float(data.get('iva_cobrado') or 0)
        except (ValueError, TypeError):
            iva_cobrado = 0
        
        try:
            interes_cobrado = float(data.get('interes_cobrado') or 0)
        except (ValueError, TypeError):
            interes_cobrado = 0
        
        try:
            otros_cargos = float(data.get('otros_cargos') or 0)
        except (ValueError, TypeError):
            otros_cargos = 0
        
        try:
            descuento_capital = float(data.get('descuento_capital') or 0)
        except (ValueError, TypeError):
            descuento_capital = 0
        
        try:
            descuento_interes = float(data.get('descuento_interes') or 0)
        except (ValueError, TypeError):
            descuento_interes = 0
        
        cobranza = Cobranza(
            numero_recibo=numero_recibo,
            cuota_id=data.get('cuota_id'),
            fecha_cobro=fecha_cobro,
            cobrador_id=cobrador_id_val,
            concepto=data.get('concepto') or '',
            importe_cuota=importe_cuota,
            iva_cobrado=iva_cobrado,
            interes_cobrado=interes_cobrado,
            otros_cargos=otros_cargos,
            descuento_capital=descuento_capital,
            descuento_interes=descuento_interes
        )
        
        # Calcular totales
        cobranza.subtotal = (importe_cuota + interes_cobrado + otros_cargos -
                            descuento_capital - descuento_interes)
        cobranza.total_cobrado = cobranza.subtotal + iva_cobrado
        
        # Actualizar cuota
        cuota_id = data.get('cuota_id')
        if cuota_id:
            try:
                cuota = Cuota.query.get(cuota_id)
                if cuota:
                    # Verificar que el saldo sea 0 o muy cercano antes de marcar como pagada
                    saldo_anterior = cuota.saldo if cuota.saldo is not None else cuota.total
                    nuevo_saldo = max(0, (saldo_anterior or 0) - importe_cuota)
                    cuota.saldo = nuevo_saldo
                    if nuevo_saldo <= 0.01:
                        cuota.estado = 'Pagada'
                        cuota.saldo = 0
                    cobranza.nuevo_saldo = nuevo_saldo
                    db.session.add(cuota)
            except Exception as e:
                logging.warning(f"Error actualizando cuota {cuota_id}: {e}")
        
        db.session.add(cobranza)
        db.session.commit()
        
        return jsonify(cobranza.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        logging.error(f"Error en create_cobranza: {e}", exc_info=True)
        return jsonify({'error': f'Error al crear la cobranza: {str(e)}'}), 500

@cobranzas_bp.route('/cuotas-vencidas', methods=['GET'])
@permiso_required('cobranzas', 'listar')
def get_cuotas_vencidas(current_user):
    """GET /api/cobranzas/cuotas-vencidas - Obtiene cuotas pendientes y venta activa"""
    fraccion_id = request.args.get('fraccion_id', type=int)
    manzana_param = request.args.get('manzana')
    lote_num = request.args.get('lote', type=int)
    
    if not (fraccion_id and manzana_param and lote_num):
        return jsonify({'error': 'Fracción, manzana y lote requeridos'}), 400
    
    from models import Manzana, Lote
    
    # Manejar manzana que puede ser número o string (ej: "1A", "B2")
    # Intentar convertir a int, si falla usar el string directamente
    try:
        manzana_num = int(manzana_param)
        manzana = Manzana.query.filter_by(fraccion_id=fraccion_id, numero=manzana_num).first()
    except (ValueError, TypeError):
        # Si tiene letras, buscar por string
        manzana = Manzana.query.filter_by(fraccion_id=fraccion_id).filter(
            Manzana.numero == str(manzana_param)
        ).first()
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
    # Filtrar por estado Y por saldo > 0 (o saldo es None, que significa que no se ha pagado nada)
    # Usar distinct() para evitar duplicados
    cuotas = Cuota.query.filter(
        Cuota.venta_id == venta_activa.id,
        Cuota.estado.in_(['Pendiente', 'Vencida']),
        db.or_(
            Cuota.saldo > 0,
            Cuota.saldo.is_(None)
        )
    ).order_by(Cuota.numero_cuota.asc()).all()
    
    # Eliminar duplicados por id (por si acaso)
    cuotas_unicas = {}
    for cuota in cuotas:
        if cuota.id not in cuotas_unicas:
            cuotas_unicas[cuota.id] = cuota
    cuotas = list(cuotas_unicas.values())
    
    # Calcular interés moratorio para cuotas vencidas
    fecha_actual = date.today()
    cuotas_con_interes = []
    
    # Verificar que venta_activa existe antes de usarla
    if not venta_activa:
        return jsonify({
            'cuotas': [],
            'venta': None,
            'cliente': None
        }), 200
    
    try:
        for cuota in cuotas:
            try:
                cuota_dict = cuota.to_dict()
                
                # Si la cuota está vencida y tiene porcentaje de interés configurado, calcular interés moratorio
                if (cuota and cuota.fecha_vencimiento and 
                    venta_activa.porcentaje_interes is not None and 
                    venta_activa.cobrar_interes):
                    
                    # Verificar si está vencida
                    if cuota.fecha_vencimiento < fecha_actual:
                        # Calcular interés moratorio sobre (capital + iva) según el porcentaje de la venta
                        capital = float(cuota.capital or 0)
                        iva = float(cuota.iva or 0)
                        base_interes = capital + iva  # Calcular sobre capital con IVA
                        porcentaje = float(venta_activa.porcentaje_interes or 0)
                        interes_moratorio = base_interes * (porcentaje / 100)
                        
                        # Actualizar el interés en el diccionario
                        cuota_dict['interes'] = interes_moratorio
                        
                        # Recalcular el total con el interés moratorio
                        cuota_dict['total'] = capital + iva + interes_moratorio
                    else:
                        # Si no está vencida, el interés es 0
                        cuota_dict['interes'] = cuota_dict.get('interes', 0) or 0
                else:
                    # Si no tiene interés configurado, el interés es 0
                    cuota_dict['interes'] = cuota_dict.get('interes', 0) or 0
                
                cuotas_con_interes.append(cuota_dict)
            except Exception as e:
                # Si hay error con una cuota específica, usar su valor original
                logging.warning(f"Error procesando cuota {cuota.id if cuota and hasattr(cuota, 'id') else 'unknown'}: {e}")
                try:
                    cuotas_con_interes.append(cuota.to_dict())
                except:
                    # Si ni siquiera podemos obtener el dict, saltar esta cuota
                    pass
    except Exception as e:
        # Si hay error general, usar las cuotas sin modificar
        logging.error(f"Error calculando intereses moratorios: {e}")
        import traceback
        logging.error(traceback.format_exc())
        try:
            cuotas_con_interes = [c.to_dict() for c in cuotas]
        except:
            cuotas_con_interes = []
    
    # Incluir información de la venta y cliente en la respuesta
    try:
        venta_dict = venta_activa.to_dict()
        if venta_activa.cliente:
            venta_dict['cliente'] = venta_activa.cliente.to_dict()
        if venta_activa.lote:
            venta_dict['lote'] = venta_activa.lote.to_dict()
        
        # Incluir las cuotas en venta_dict para que el frontend las tenga disponibles
        venta_dict['cuotas'] = cuotas_con_interes
        
        return jsonify({
            'cuotas': cuotas_con_interes,
            'venta': venta_dict,
            'cliente': venta_activa.cliente.to_dict() if venta_activa.cliente else None
        }), 200
    except Exception as e:
        logging.error(f"Error generando respuesta: {e}")
        import traceback
        logging.error(traceback.format_exc())
        # Devolver respuesta mínima en caso de error
        return jsonify({
            'cuotas': cuotas_con_interes,
            'venta': None,
            'cliente': None
        }), 200

# DEPRECATED: Este endpoint ya no se usa. Usar /cuotas-vencidas con fracción-manzana-lote
# @cobranzas_bp.route('/cliente/<int:cliente_id>/cuotas', methods=['GET'])
# @token_required
# def get_cliente_cuotas(current_user, cliente_id):
#     """DEPRECATED: Usar /cuotas-vencidas con fracción-manzana-lote"""
#     return jsonify({'error': 'Este endpoint está deprecado. Use /cuotas-vencidas con fracción-manzana-lote'}), 410

@cobranzas_bp.route('/registrar-multiple', methods=['POST'])
@permiso_required('cobranzas', 'agregar')
def registrar_cobranzas_multiples(current_user):
    """POST /api/cobranzas/registrar-multiple - Registra múltiples cuotas (puede incluir pago adelantado)"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'No se recibieron datos'}), 400
        
        cuotas_ids = data.get('cuotas_ids')
        cuotas_detalle = data.get('cuotas')
        fecha_cobro = _parse_date(data.get('fecha_cobro'), date.today())
        concepto_base = data.get('concepto') or ''
        # Si cobrador_id es None o "oficina", guardar como None (Oficina)
        cobrador_id_raw = data.get('cobrador_id')
        if cobrador_id_raw is None or cobrador_id_raw == "oficina":
            cobrador_id = None
        else:
            try:
                cobrador_id = int(cobrador_id_raw)
            except (ValueError, TypeError):
                cobrador_id = None
        
        try:
            otros_global = float(data.get('otros_cargos') or 0)
        except (ValueError, TypeError):
            otros_global = 0
        
        try:
            total_cobrar = float(data.get('total_cobrar') or 0)  # Total a cobrar desde el frontend
        except (ValueError, TypeError):
            total_cobrar = 0
        
        try:
            monto_adelantado = float(data.get('monto_adelantado') or 0)  # Monto adelantado opcional
        except (ValueError, TypeError):
            monto_adelantado = 0
        
        cliente_id = data.get('cliente_id')
        venta_id = data.get('venta_id')

        total_cobrado = 0
        total_iva = 0
        total_interes = 0
        recibos = []

        if cuotas_detalle and isinstance(cuotas_detalle, list):
            # Obtener número de factura base (se incrementará para cada cuota si es necesario)
            # Para evitar conflictos de unique, generamos un número base y luego lo incrementamos
            numero_factura_base = _obtener_siguiente_numero_factura()
            
            # Calcular totales primero para determinar proporciones si hay total_cobrar del frontend
            total_calculado_backend = 0
            cuotas_info = []
            
            for idx, cuota_info in enumerate(cuotas_detalle, start=1):
                cuota_id = cuota_info.get('cuota_id')
                cuota = Cuota.query.get(cuota_id)
                if not cuota:
                    continue

                # Obtener los valores a cobrar (lo que realmente se está pagando)
                capital = float(cuota_info.get('capital') if cuota_info.get('capital') is not None else cuota.capital or 0)
                iva = float(cuota_info.get('iva') if cuota_info.get('iva') is not None else cuota.iva or 0)
                
                # Intereses solo moratorios: calcular sobre capital con IVA solo si la cuota está vencida
                interes = 0
                try:
                    if cuota.fecha_vencimiento and fecha_cobro > cuota.fecha_vencimiento:
                        # Cuota vencida: calcular interés moratorio sobre (capital + iva)
                        venta = cuota.venta
                        if venta and hasattr(venta, 'porcentaje_interes') and hasattr(venta, 'cobrar_interes'):
                            if venta.porcentaje_interes is not None and venta.cobrar_interes:
                                try:
                                    base_interes = capital + iva  # Calcular sobre capital con IVA
                                    porcentaje_interes = float(venta.porcentaje_interes or 0)
                                    interes = base_interes * (porcentaje_interes / 100)
                                except (ValueError, TypeError, AttributeError) as e:
                                    logging.warning(f"Error calculando interés moratorio para cuota {cuota.id}: {e}")
                                    interes = 0
                    else:
                        # Si el frontend envía interés explícitamente, usarlo (para compatibilidad)
                        try:
                            interes = float(cuota_info.get('interes') if cuota_info.get('interes') is not None else 0)
                        except (ValueError, TypeError):
                            interes = 0
                except Exception as e:
                    logging.warning(f"Error procesando interés para cuota {cuota.id}: {e}")
                    interes = 0
                try:
                    otros_cargos = float(cuota_info.get('otros_cargos') or 0)
                except (ValueError, TypeError):
                    otros_cargos = 0
                
                try:
                    descuento_capital = float(cuota_info.get('descuento_capital') or 0)
                except (ValueError, TypeError):
                    descuento_capital = 0
                
                try:
                    descuento_interes = float(cuota_info.get('descuento_interes') or 0)
                except (ValueError, TypeError):
                    descuento_interes = 0

                # Calcular subtotal (capital + interes + otros - descuentos)
                subtotal = capital + interes + otros_cargos - descuento_capital - descuento_interes
                if subtotal < 0:
                    subtotal = 0
                
                # El total a cobrar es subtotal + IVA (este es el monto total que se paga)
                total_linea = subtotal + iva
                total_calculado_backend += total_linea
                
                cuotas_info.append({
                    'cuota': cuota,
                    'cuota_info': cuota_info,
                    'capital': capital,
                    'interes': interes,
                    'iva': iva,
                    'otros_cargos': otros_cargos,
                    'descuento_capital': descuento_capital,
                    'descuento_interes': descuento_interes,
                    'subtotal': subtotal,
                    'total_linea': total_linea
                })
            
            # Acumular totales de todas las cuotas
            total_capital_acumulado = 0
            total_interes_acumulado = 0
            total_iva_acumulado = 0
            total_otros_acumulado = 0
            total_descuento_capital_acumulado = 0
            total_descuento_interes_acumulado = 0
            total_subtotal_acumulado = 0
            primera_cuota = None
            
            # Procesar cada cuota para actualizar su estado y saldo
            for idx, info in enumerate(cuotas_info, start=1):
                cuota = info['cuota']
                cuota_info = info['cuota_info']
                capital = info['capital']
                interes = info['interes']
                iva = info['iva']
                otros_cargos = info['otros_cargos']
                descuento_capital = info['descuento_capital']
                descuento_interes = info['descuento_interes']
                subtotal = info['subtotal']
                total_linea = info['total_linea']

                # Guardar la primera cuota para asociarla a la cobranza
                if idx == 1:
                    primera_cuota = cuota

                # Obtener el saldo actual de la cuota (si es None, usar el total original)
                saldo_anterior = cuota.saldo if cuota.saldo is not None else cuota.total
                
                # Lo que se aplica al saldo es el capital + interes + iva (sin descuentos)
                # Los descuentos reducen el monto a cobrar pero no afectan directamente el saldo
                aplicado_al_saldo = capital + interes + iva
                
                # Calcular nuevo saldo restando lo aplicado
                nuevo_saldo = max(0, (saldo_anterior or 0) - aplicado_al_saldo)
                
                # Actualizar el saldo de la cuota
                cuota.saldo = nuevo_saldo
                
                # Si el saldo es 0 o muy cercano a 0 (menor a 0.01), marcar como pagada
                if nuevo_saldo <= 0.01:
                    cuota.estado = 'Pagada'
                    cuota.saldo = 0  # Asegurar que sea exactamente 0
                
                # IMPORTANTE: Si el capital aplicado es igual o mayor al total de la cuota, también marcar como pagada
                # Esto asegura que las cuotas se marquen correctamente incluso con descuentos
                if aplicado_al_saldo >= (cuota.total or 0):
                    cuota.estado = 'Pagada'
                    cuota.saldo = 0

                # Acumular totales para la cobranza única
                total_capital_acumulado += capital
                total_interes_acumulado += interes
                total_iva_acumulado += iva
                total_otros_acumulado += otros_cargos
                total_descuento_capital_acumulado += descuento_capital
                total_descuento_interes_acumulado += descuento_interes
                total_subtotal_acumulado += subtotal
                
                # Agregar la cuota a la sesión para actualizar su estado
                db.session.add(cuota)
            
            # Si hay monto adelantado, aplicarlo a la siguiente cuota pendiente ANTES de crear la cobranza
            proxima_cuota_adelantado = None
            nuevo_saldo_adelantado = None
            capital_original_adelantado = None  # Guardar el capital original para verificación
            if monto_adelantado > 0 and cliente_id and venta_id:
                try:
                    # Buscar la siguiente cuota pendiente de la venta (que no esté en las cuotas ya procesadas)
                    cuotas_procesadas_ids = [info['cuota'].id for info in cuotas_info]
                    cuotas_pendientes = Cuota.query.filter(
                        Cuota.venta_id == venta_id,
                        Cuota.estado.in_(['Pendiente', 'Vencida']),
                        Cuota.id.notin_(cuotas_procesadas_ids),  # Excluir las cuotas ya procesadas
                        db.or_(
                            Cuota.saldo > 0,
                            Cuota.saldo.is_(None)
                        )
                    ).order_by(Cuota.numero_cuota.asc()).all()
                    
                    if cuotas_pendientes:
                        proxima_cuota_adelantado = cuotas_pendientes[0]
                        saldo_anterior = proxima_cuota_adelantado.saldo if proxima_cuota_adelantado.saldo is not None else proxima_cuota_adelantado.total
                        
                        # Guardar valores originales antes de modificar
                        capital_original_adelantado = proxima_cuota_adelantado.capital or 0
                        total_original = proxima_cuota_adelantado.total or 0
                        
                        # Validar que el monto adelantado no exceda el saldo de la cuota
                        if monto_adelantado > (saldo_anterior or 0):
                            raise ValueError(f'El monto adelantado ({monto_adelantado:,.2f}) no puede ser mayor al saldo disponible de la cuota (${saldo_anterior:,.2f}).')
                        
                        # IMPORTANTE: Descontar el monto adelantado del TOTAL de la cuota
                        # El total se calcula como: capital + interes + iva
                        # Descontamos el monto adelantado del capital (y por tanto del total)
                        capital_anterior = capital_original_adelantado
                        
                        # Descontar el monto adelantado del capital
                        nuevo_capital = max(0, capital_anterior - monto_adelantado)
                        proxima_cuota_adelantado.capital = nuevo_capital
                        
                        # Recalcular el total: capital + interes + iva (con el capital ya descontado)
                        nuevo_total = nuevo_capital + (proxima_cuota_adelantado.interes or 0) + (proxima_cuota_adelantado.iva or 0)
                        proxima_cuota_adelantado.total = nuevo_total
                        
                        # Aplicar el monto adelantado al saldo de la siguiente cuota
                        nuevo_saldo_adelantado = max(0, (saldo_anterior or 0) - monto_adelantado)
                        proxima_cuota_adelantado.saldo = nuevo_saldo_adelantado
                        
                        # Si el saldo queda en 0, marcar como pagada
                        if nuevo_saldo_adelantado <= 0.01:
                            proxima_cuota_adelantado.estado = 'Pagada'
                            proxima_cuota_adelantado.saldo = 0
                        else:
                            # Si aún tiene saldo, asegurar que el estado sea Pendiente o Vencida
                            if proxima_cuota_adelantado.estado == 'Pagada':
                                # Si estaba pagada pero ahora tiene saldo, cambiar a Pendiente
                                proxima_cuota_adelantado.estado = 'Pendiente'
                        
                        # Marcar la cuota como modificada para que SQLAlchemy la actualice
                        # Esto es importante para asegurar que los cambios se persistan
                        from sqlalchemy.orm.attributes import flag_modified
                        flag_modified(proxima_cuota_adelantado, 'capital')
                        flag_modified(proxima_cuota_adelantado, 'total')
                        flag_modified(proxima_cuota_adelantado, 'saldo')
                        flag_modified(proxima_cuota_adelantado, 'estado')
                        
                        # Agregar la cuota a la sesión (si no está ya)
                        db.session.add(proxima_cuota_adelantado)
                        
                        # Hacer flush para asegurar que los cambios se guarden antes del commit
                        db.session.flush()
                        
                        # Refrescar la cuota desde la base de datos para verificar que se guardó
                        db.session.refresh(proxima_cuota_adelantado)
                except Exception as e:
                    db.session.rollback()
                    return jsonify({'error': f'Error al aplicar pago adelantado: {str(e)}'}), 500

            # Crear UNA SOLA cobranza con el total acumulado de todas las cuotas + monto adelantado
            if primera_cuota:
                numero_recibo = _generar_numero_recibo()
                numero_factura = numero_factura_base
                
                # Calcular el total a cobrar (incluye monto adelantado si existe)
                if total_cobrar > 0:
                    # Usar el total_cobrar del frontend (ya incluye el monto adelantado)
                    total_cobrado_final = total_cobrar
                else:
                    # Usar el total calculado (subtotal + IVA) + monto adelantado
                    total_cobrado_final = total_subtotal_acumulado + total_iva_acumulado + monto_adelantado
                
                # Actualizar concepto si hay monto adelantado
                concepto_final = concepto_base
                if monto_adelantado > 0 and proxima_cuota_adelantado:
                    concepto_final = f"{concepto_base} - Incluye pago adelantado de Cuota {proxima_cuota_adelantado.numero_cuota}"
                
                # Calcular otros_cargos: incluir el monto adelantado si existe
                # IMPORTANTE: Si hay monto adelantado, lo guardamos en otros_cargos
                # Si también hay otros_cargos reales, se suman ambos
                # En get_cobranzas, si el concepto menciona adelantado, asumimos que otros_cargos contiene el adelantado
                # (esto funciona si no hay otros cargos reales, o si el adelantado se suma a otros_cargos)
                otros_cargos_final = total_otros_acumulado + monto_adelantado
                
                # Crear la cobranza única con todos los totales acumulados + monto adelantado
                # (El nuevo_saldo se calculará después de hacer flush de todas las cuotas)
                cobranza = Cobranza(
                    numero_recibo=numero_recibo,
                    numero_factura=numero_factura,
                    cuota_id=primera_cuota.id,  # Asociar a la primera cuota
                    fecha_cobro=fecha_cobro,
                    cobrador_id=cobrador_id,
                    concepto=concepto_final,  # El concepto incluye todas las cuotas y el adelantado si existe
                    importe_cuota=total_capital_acumulado + monto_adelantado,  # Capital total cobrado + adelantado
                    iva_cobrado=total_iva_acumulado,  # IVA total cobrado (el adelantado no tiene IVA)
                    interes_cobrado=total_interes_acumulado,  # Interés total cobrado
                    otros_cargos=otros_cargos_final,  # Otros cargos totales + monto adelantado
                    descuento_capital=total_descuento_capital_acumulado,  # Descuento en capital total
                    descuento_interes=total_descuento_interes_acumulado,  # Descuento en interés total
                    subtotal=total_subtotal_acumulado + monto_adelantado,  # Subtotal total (antes de IVA) + adelantado
                    total_cobrado=total_cobrado_final,  # TOTAL PAGADO (todas las cuotas + adelantado)
                    nuevo_saldo=0  # Se calculará después
                )
                
                db.session.add(cobranza)
                db.session.flush()
                
                # Calcular el nuevo saldo total DESPUÉS de actualizar todas las cuotas
                # Sumar los saldos de todas las cuotas pendientes de la venta
                nuevo_saldo_total = 0
                if venta_id:
                    from models import Venta
                    venta = Venta.query.get(venta_id)
                    if venta:
                        # Obtener todas las cuotas de la venta y sumar sus saldos
                        # Usar refresh para asegurar que tenemos los datos actualizados
                        todas_las_cuotas = Cuota.query.filter_by(venta_id=venta_id).all()
                        for cuota in todas_las_cuotas:
                            # Refrescar la cuota para obtener el estado más reciente
                            db.session.refresh(cuota)
                            if cuota.estado in ['Pendiente', 'Vencida']:
                                saldo_cuota = cuota.saldo if cuota.saldo is not None else cuota.total
                                nuevo_saldo_total += (saldo_cuota or 0)
                
                # Actualizar el nuevo_saldo de la cobranza con el valor calculado
                cobranza.nuevo_saldo = nuevo_saldo_total
                db.session.add(cobranza)
                db.session.flush()
                
                recibos.append(cobranza.to_dict())
                total_cobrado = total_cobrado_final
                total_iva = total_iva_acumulado
                total_interes = total_interes_acumulado
                
                # Hacer commit de todos los cambios
                try:
                    db.session.commit()
                    
                    # Después del commit, verificar que la cuota adelantada se actualizó correctamente
                    if monto_adelantado > 0 and proxima_cuota_adelantado and nuevo_saldo_adelantado is not None:
                        try:
                            # Obtener la cuota fresca desde la base de datos para verificar
                            cuota_verificacion = Cuota.query.get(proxima_cuota_adelantado.id)
                            if cuota_verificacion:
                                # Verificar que el total y el saldo se hayan actualizado correctamente
                                total_actual = cuota_verificacion.total or 0
                                saldo_actual = cuota_verificacion.saldo if cuota_verificacion.saldo is not None else cuota_verificacion.total
                                saldo_esperado = nuevo_saldo_adelantado if nuevo_saldo_adelantado > 0.01 else 0
                                
                                # Calcular el total esperado (capital - monto_adelantado + interes + iva)
                                # Usar el capital original guardado antes de la modificación
                                if capital_original_adelantado is not None:
                                    capital_esperado = max(0, capital_original_adelantado - monto_adelantado)
                                    total_esperado = capital_esperado + (cuota_verificacion.interes or 0) + (cuota_verificacion.iva or 0)
                                else:
                                    # Si no tenemos el capital original, calcular desde el capital actual
                                    capital_actual_verificacion = cuota_verificacion.capital or 0
                                    capital_esperado = max(0, capital_actual_verificacion)
                                    total_esperado = capital_esperado + (cuota_verificacion.interes or 0) + (cuota_verificacion.iva or 0)
                                
                                # Si el total o el saldo no coinciden, forzar la actualización
                                if abs(total_actual - total_esperado) > 0.01 or abs((saldo_actual or 0) - saldo_esperado) > 0.01:
                                    cuota_verificacion.capital = capital_esperado
                                    cuota_verificacion.total = total_esperado
                                    cuota_verificacion.saldo = saldo_esperado
                                    if saldo_esperado <= 0.01:
                                        cuota_verificacion.estado = 'Pagada'
                                        cuota_verificacion.saldo = 0
                                    db.session.add(cuota_verificacion)
                                    db.session.commit()
                        except Exception as e:
                            # Si falla la verificación, no es crítico, solo loguear
                            logging.warning(f"Error verificando cuota adelantada: {e}")
                except Exception as e:
                    db.session.rollback()
                    logging.error(f"Error al guardar las cobranzas: {e}", exc_info=True)
                    return jsonify({'error': f'Error al guardar las cobranzas: {str(e)}'}), 500

                # El total final ya incluye el monto adelantado si se procesó
                total_final = total_cobrado

                return jsonify({
                    'recibos': recibos,
                    'resumen': {
                        'cantidad': len(recibos),
                        'total_cobrado': total_final,
                        'total_iva': total_iva,
                        'total_interes': total_interes,
                        'monto_adelantado': monto_adelantado if monto_adelantado > 0 else 0
                    }
                }), 201

        # Compatibilidad hacia atrás (solo lista de IDs) - Este código nunca se ejecutará porque hay un return arriba
        # Se mantiene por si se necesita en el futuro
        cuotas_ids = cuotas_ids or []
        
        for i, cuota_id in enumerate(cuotas_ids):
            try:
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
                    importe_cuota=cuota.capital or 0,
                    iva_cobrado=cuota.iva or 0,
                    interes_cobrado=cuota.interes or 0,
                    otros_cargos=otros_global
                )
                
                cobranza.subtotal = (cuota.capital or 0) + (cuota.interes or 0) + otros_global
                cobranza.total_cobrado = cobranza.subtotal + (cuota.iva or 0)
                cuota.estado = 'Pagada'
                cuota.saldo = 0
                
                db.session.add(cobranza)
                
                total_cobrado += cobranza.total_cobrado
                total_iva += cobranza.iva_cobrado
                total_interes += cobranza.interes_cobrado
                recibos.append(cobranza.to_dict())
            except Exception as e:
                logging.error(f"Error procesando cuota {cuota_id}: {e}", exc_info=True)
                continue
        
        try:
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            logging.error(f"Error al guardar cobranzas (compatibilidad): {e}", exc_info=True)
            return jsonify({'error': f'Error al guardar las cobranzas: {str(e)}'}), 500
        
        return jsonify({
            'recibos': recibos,
            'resumen': {
                'cantidad': len(recibos),
                'total_cobrado': total_cobrado,
                'total_iva': total_iva,
                'total_interes': total_interes
            }
        }), 201
    except Exception as e:
        db.session.rollback()
        logging.error(f"Error crítico en registrar_cobranzas_multiples: {e}", exc_info=True)
        return jsonify({'error': f'Error al procesar la solicitud: {str(e)}'}), 500

@cobranzas_bp.route('/pago-adelantado', methods=['POST'])
@permiso_required('cobranzas', 'agregar')
def registrar_pago_adelantado(current_user):
    """POST /api/cobranzas/pago-adelantado - Registra un pago adelantado que se descuenta de próximas cuotas"""
    data = request.get_json()
    
    cliente_id = data.get('cliente_id')
    monto_adelantado = data.get('monto_adelantado', 0)
    fecha_cobro = data.get('fecha_cobro', str(date.today()))
    concepto = data.get('concepto') or 'Pago adelantado'
    # Si cobrador_id es None o "oficina", guardar como None (Oficina)
    cobrador_id_raw = data.get('cobrador_id')
    if cobrador_id_raw is None or cobrador_id_raw == "oficina":
        cobrador_id = None
    else:
        try:
            cobrador_id = int(cobrador_id_raw)
        except (ValueError, TypeError):
            cobrador_id = None
    
    if not cliente_id or monto_adelantado <= 0:
        return jsonify({'error': 'Cliente y monto adelantado son requeridos'}), 400
    
    # Convertir fecha
    if isinstance(fecha_cobro, str):
        fecha_cobro = datetime.fromisoformat(fecha_cobro).date()
    
    # Buscar todas las cuotas pendientes del cliente para calcular el nuevo saldo total
    # Filtrar por estado Y por saldo > 0 (o saldo es None, que significa que no se ha pagado nada)
    cuotas_pendientes = Cuota.query.join(Venta).filter(
        Venta.cliente_id == cliente_id,
        Cuota.estado.in_(['Pendiente', 'Vencida']),
        db.or_(
            Cuota.saldo > 0,
            Cuota.saldo.is_(None)
        )
    ).order_by(Cuota.fecha_vencimiento.asc()).all()
    
    if not cuotas_pendientes:
        return jsonify({'error': 'No hay cuotas pendientes para este cliente'}), 404
    
    # Calcular el nuevo saldo total (suma de todos los saldos pendientes de cuotas)
    saldo_total_cuotas = sum(
        (c.saldo if c.saldo is not None else c.total) or 0 
        for c in cuotas_pendientes
    )
    
    # Validar que el monto adelantado no sea mayor al nuevo saldo total
    if monto_adelantado > saldo_total_cuotas:
        return jsonify({'error': f'El monto adelantado no puede ser mayor al nuevo saldo disponible (${saldo_total_cuotas:,.2f})'}), 400
    
    # Obtener la próxima cuota para aplicar el pago
    proxima_cuota = cuotas_pendientes[0]
    
    # Obtener el saldo actual de la cuota (si es None, usar el total original)
    saldo_anterior_cuota = proxima_cuota.saldo if proxima_cuota.saldo is not None else proxima_cuota.total
    
    # Validar que el monto adelantado no sea mayor al saldo disponible de la cuota
    if monto_adelantado > (saldo_anterior_cuota or 0):
        return jsonify({'error': f'El monto adelantado no puede ser mayor al saldo disponible de la cuota (${saldo_anterior_cuota:,.2f})'}), 400
    
    # Obtener número de factura único
    numero_factura = _obtener_siguiente_numero_factura()
    
    # Generar número de recibo único (usar función que garantiza unicidad)
    numero_recibo = data.get('numero_recibo') or _generar_numero_recibo("ADEL")
    
    # Obtener total_cobrar del frontend si está disponible
    total_cobrar_adelantado = float(data.get('total_cobrar') or monto_adelantado)
    
    # Calcular nuevo saldo de la cuota (asegurar que no sea negativo)
    # El pago adelantado reduce el saldo, pero NO modifica el capital ni el total original
    nuevo_saldo_cuota = max(0, (saldo_anterior_cuota or 0) - monto_adelantado)
    
    # Crear cobranza con el pago adelantado
    # El pago adelantado se registra como un pago que reduce el saldo
    cobranza = Cobranza(
        numero_recibo=numero_recibo,  # Mantener por compatibilidad
        numero_factura=numero_factura,  # Nuevo campo: número de factura secuencial
        cuota_id=proxima_cuota.id,
        fecha_cobro=fecha_cobro,
        cobrador_id=cobrador_id,
        concepto=f"{concepto} - Cuota {proxima_cuota.numero_cuota}",
        importe_cuota=monto_adelantado,  # El monto adelantado se aplica al capital (se guarda así para registro)
        iva_cobrado=0,  # No hay IVA en el pago adelantado
        interes_cobrado=0,  # No hay interés en el pago adelantado
        otros_cargos=0,
        descuento_capital=0,  # No es un descuento, es un pago adelantado
        descuento_interes=0,
        subtotal=monto_adelantado,  # El subtotal es el monto adelantado
        total_cobrado=total_cobrar_adelantado,  # El total cobrado es el monto desde frontend (totalCobrar)
        nuevo_saldo=nuevo_saldo_cuota  # Nuevo saldo después del pago adelantado
    )
    
    # Actualizar SOLO el saldo de la cuota (NO modificar capital ni total)
    # El capital y total originales se mantienen para referencia
    proxima_cuota.saldo = nuevo_saldo_cuota
    
    # Si el saldo es 0 o muy cercano a 0, marcar como pagada
    if nuevo_saldo_cuota <= 0.01:
        proxima_cuota.estado = 'Pagada'
        proxima_cuota.saldo = 0
    
    # Si el pago adelantado cubre toda la cuota, marcarla como pagada
    saldo_restante = monto_adelantado

    if proxima_cuota.total:
        if monto_adelantado >= (saldo_anterior_cuota or 0):
            proxima_cuota.estado = 'Pagada'
            proxima_cuota.saldo = 0
        saldo_restante = max(0, monto_adelantado - (saldo_anterior_cuota or 0))

    # Guardar la cobranza y actualizar la cuota
    db.session.add(cobranza)
    db.session.add(proxima_cuota)
    
    # Si sobra dinero, aplicar secuencialmente a las siguientes cuotas
    if saldo_restante > 0:
        siguientes_cuotas = Cuota.query.join(Venta).filter(
            Venta.cliente_id == cliente_id,
            Cuota.estado.in_(['Pendiente', 'Vencida']),
            Cuota.id != proxima_cuota.id,
            db.or_(
                Cuota.saldo > 0,
                Cuota.saldo.is_(None)
            )
        ).order_by(Cuota.fecha_vencimiento.asc()).all()

        for cuota in siguientes_cuotas:
            if saldo_restante <= 0:
                break
            cuota_saldo = cuota.saldo if cuota.saldo is not None else cuota.total
            if cuota_saldo is None or cuota_saldo <= 0:
                continue
            if saldo_restante >= cuota_saldo:
                cuota.saldo = 0
                cuota.estado = 'Pagada'
                saldo_restante -= cuota_saldo
            else:
                cuota.saldo = cuota_saldo - saldo_restante
                saldo_restante = 0
            db.session.add(cuota)
    
    # Hacer commit de todos los cambios
    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Error al guardar el pago adelantado: {str(e)}'}), 500
    
    return jsonify({
        'mensaje': 'Pago adelantado registrado exitosamente',
        'cobranza': cobranza.to_dict(),
        'cuota_afectada': proxima_cuota.to_dict(),
        'monto_aplicado': monto_adelantado,
        'nuevo_saldo': cobranza.nuevo_saldo
    }), 201

@cobranzas_bp.route('/<int:cobranza_id>/anular', methods=['POST'])
@permiso_required('cobranzas', 'editar')
def anular_cobranza(current_user, cobranza_id):
    """POST /api/cobranzas/<cobranza_id>/anular - Anula una cobranza y restaura el estado de la cuota"""
    cobranza = Cobranza.query.get(cobranza_id)
    
    if not cobranza:
        return jsonify({'error': 'Cobranza no encontrada'}), 404
    
    if cobranza.anulado:
        return jsonify({'error': 'Esta cobranza ya está anulada'}), 400
    
    # Verificar si la cobranza está asociada a un cierre de caja
    if cobranza.cierre_caja_id:
        return jsonify({'error': 'No se puede anular una cobranza que ya está cerrada en una planilla'}), 400
    
    try:
        # Obtener la cuota asociada
        cuota = cobranza.cuota
        if not cuota:
            return jsonify({'error': 'Cuota asociada no encontrada'}), 404
        
        # Restaurar el saldo de la cuota
        # El saldo anterior era el nuevo_saldo de la cobranza
        # Necesitamos sumar lo que se había cobrado
        saldo_actual = cuota.saldo if cuota.saldo is not None else 0
        
        # Lo que se había aplicado al saldo era: importe_cuota + interes_cobrado + iva_cobrado
        monto_aplicado = (cobranza.importe_cuota or 0) + (cobranza.interes_cobrado or 0) + (cobranza.iva_cobrado or 0)
        
        # Restaurar el saldo sumando lo que se había cobrado
        nuevo_saldo_restaurado = saldo_actual + monto_aplicado
        
        # El saldo no puede ser mayor al total de la cuota
        saldo_final = min(nuevo_saldo_restaurado, cuota.total or 0)
        
        # Actualizar la cuota
        cuota.saldo = saldo_final
        
        # Si el saldo es mayor a 0, cambiar el estado a "Pendiente" o "Vencida" según corresponda
        if saldo_final > 0:
            # Verificar si la cuota está vencida
            from datetime import date
            if cuota.fecha_vencimiento and cuota.fecha_vencimiento < date.today():
                cuota.estado = 'Vencida'
            else:
                cuota.estado = 'Pendiente'
        
        # Marcar la cobranza como anulada
        cobranza.anulado = True
        cobranza.fecha_anulacion = datetime.utcnow()
        cobranza.usuario_anula_id = current_user.id
        
        db.session.add(cuota)
        db.session.add(cobranza)
        db.session.commit()
        
        return jsonify({
            'mensaje': 'Cobranza anulada exitosamente',
            'cobranza': cobranza.to_dict(),
            'cuota_restaurada': cuota.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Error al anular la cobranza: {str(e)}'}), 500
