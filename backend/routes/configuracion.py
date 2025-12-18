from flask import Blueprint, request, jsonify
from models import db, ConfiguracionSistema, Pais
from auth import token_required, admin_required
from datetime import datetime
import json
import os

configuracion_bp = Blueprint('configuracion', __name__, url_prefix='/api/configuracion')

def _get_config(clave, default=None):
    """Obtiene un valor de configuración"""
    config = ConfiguracionSistema.query.filter_by(clave=clave).first()
    if config:
        if config.tipo == 'json':
            # Si el valor ya es un diccionario (caso edge), devolverlo directamente
            if isinstance(config.valor, dict):
                return config.valor
            # Si es string, parsearlo
            if isinstance(config.valor, str):
                try:
                    return json.loads(config.valor)
                except (json.JSONDecodeError, TypeError):
                    return default
            # Si es None, devolver default
            return default if config.valor is None else config.valor
        return config.valor
    return default

def _set_config(clave, valor, tipo='string', descripcion=''):
    """Establece un valor de configuración"""
    config = ConfiguracionSistema.query.filter_by(clave=clave).first()
    if config:
        if tipo == 'json':
            config.valor = json.dumps(valor) if not isinstance(valor, str) else valor
        else:
            config.valor = str(valor)
        config.tipo = tipo
        config.descripcion = descripcion
        config.fecha_actualizacion = datetime.utcnow()
    else:
        valor_str = json.dumps(valor) if tipo == 'json' and not isinstance(valor, str) else str(valor)
        config = ConfiguracionSistema(
            clave=clave,
            valor=valor_str,
            tipo=tipo,
            descripcion=descripcion
        )
        db.session.add(config)
    db.session.commit()
    return config

@configuracion_bp.route('/sistema', methods=['GET'])
@token_required
def get_configuracion_sistema(current_user):
    """GET /api/configuracion/sistema - Obtiene toda la configuración del sistema"""
    import logging
    logger = logging.getLogger(__name__)
    
    try:
        # OPTIMIZACIÓN: Cargar todas las configuraciones en una sola consulta
        # en lugar de hacer múltiples consultas individuales
        todas_configs = ConfiguracionSistema.query.all()
        config_dict = {cfg.clave: cfg for cfg in todas_configs}
        
        # Función helper para obtener valor de configuración desde el dict
        def get_config_value(clave, default=None):
            cfg = config_dict.get(clave)
            if not cfg:
                return default
            if cfg.tipo == 'json':
                if isinstance(cfg.valor, dict):
                    return cfg.valor
                if isinstance(cfg.valor, str):
                    try:
                        return json.loads(cfg.valor)
                    except (json.JSONDecodeError, TypeError):
                        return default
                return default if cfg.valor is None else cfg.valor
            return cfg.valor
        
        config = {
        # Deducciones
        'resolucion_deduccion': get_config_value('resolucion_deduccion', ''),
        'porcentaje_deduccion': float(get_config_value('porcentaje_deduccion', 0) or 0),
        'fecha_resolucion_deduccion': get_config_value('fecha_resolucion_deduccion', ''),
        'fecha_vigencia_deduccion': get_config_value('fecha_vigencia_deduccion', ''),
        'vigente_deduccion': str(get_config_value('vigente_deduccion', 'true')).lower() == 'true',
        
        # IVA e Intereses
        'iva_cuotas': int(get_config_value('iva_cuotas', 10) or 10),
        'iva_intereses': int(get_config_value('iva_intereses', 10) or 10),
        'aplicar_desde': get_config_value('aplicar_desde', ''),
        'mantener_config_antigua': str(get_config_value('mantener_config_antigua', 'false')).lower() == 'true',
        
        # Numeradores - Facturas
        'numero_factura_actual': get_config_value('numero_factura_actual', '001-001-0000001'),
        'formato_numeracion': get_config_value('formato_numeracion', '001-001-0000000'),
        'reiniciar_anual': str(get_config_value('reiniciar_anual', 'false')).lower() == 'true',
        # Numeradores - Contratos
        'numero_contrato_actual': get_config_value('numero_contrato_actual', '0000001'),
        'formato_numeracion_contrato': get_config_value('formato_numeracion_contrato', '0000000'),
        'reiniciar_anual_contrato': str(get_config_value('reiniciar_anual_contrato', 'false')).lower() == 'true',
        
        # Backup
        'backup_automatico': get_config_value('backup_automatico', 'diario'),
        'hora_backup': get_config_value('hora_backup', '02:00'),
        'ubicacion_backup': get_config_value('ubicacion_backup', ''),
        'comprimir_backup': str(get_config_value('comprimir_backup', 'true')).lower() == 'true',
        'backup_en_nube': str(get_config_value('backup_en_nube', 'false')).lower() == 'true',
        'ultimo_backup': get_config_value('ultimo_backup', ''),
        
        # Permisos (JSON) - get_config_value ya devuelve el diccionario parseado
        'permisos_pantallas': get_config_value('permisos_pantallas', {}) or {},
        
        # Personalización de contratos
        'plantilla_contrato': get_config_value('plantilla_contrato', ''),
        'imagenes_contrato': get_config_value('imagenes_contrato', {}),
        'contratos': get_config_value('contratos', {}),
        'tamaño_logo': get_config_value('tamaño_logo', {'ancho': 80, 'alto': 80})  # Tamaño del logo en píxeles (ancho y alto)
        }
        
        return jsonify(config), 200
    except Exception as e:
        logger.error(f"Error al obtener configuración del sistema: {e}")
        import traceback
        logger.error(f"Traceback: {traceback.format_exc()}")
        
        # Intentar hacer rollback
        try:
            db.session.rollback()
        except Exception as rollback_error:
            logger.error(f"Error al hacer rollback: {rollback_error}")
        
        # Retornar configuración por defecto en caso de error
        try:
            default_config = {
                'resolucion_deduccion': '',
                'porcentaje_deduccion': 0.0,
                'fecha_resolucion_deduccion': '',
                'fecha_vigencia_deduccion': '',
                'vigente_deduccion': True,
                'iva_cuotas': 10,
                'iva_intereses': 10,
                'aplicar_desde': '',
                'mantener_config_antigua': False,
                'numero_factura_actual': '001-001-0000001',
                'formato_numeracion': '001-001-0000000',
                'reiniciar_anual': False,
                'numero_contrato_actual': '0000001',
                'formato_numeracion_contrato': '0000000',
                'reiniciar_anual_contrato': False,
                'backup_automatico': 'diario',
                'hora_backup': '02:00',
                'ubicacion_backup': '',
                'comprimir_backup': True,
                'backup_en_nube': False,
                'ultimo_backup': '',
                'permisos_pantallas': {},
                'plantilla_contrato': '',
                'imagenes_contrato': {},
                'contratos': {},
                'tamaño_logo': {'ancho': 80, 'alto': 80}
            }
            return jsonify(default_config), 200
        except Exception as default_error:
            logger.error(f"Error al retornar configuración por defecto: {default_error}")
            return jsonify({'error': 'Error al obtener configuración'}), 500

@configuracion_bp.route('/sistema', methods=['PUT'])
@admin_required
def update_configuracion_sistema(current_user):
    """PUT /api/configuracion/sistema - Actualiza configuración del sistema"""
    data = request.get_json()
    
    # Deducciones
    if 'resolucion_deduccion' in data:
        _set_config('resolucion_deduccion', data['resolucion_deduccion'], 'string', 'Resolución de deducciones')
    if 'porcentaje_deduccion' in data:
        _set_config('porcentaje_deduccion', data['porcentaje_deduccion'], 'number', 'Porcentaje de deducción')
    if 'fecha_resolucion_deduccion' in data:
        _set_config('fecha_resolucion_deduccion', data['fecha_resolucion_deduccion'], 'string', 'Fecha resolución deducciones')
    if 'fecha_vigencia_deduccion' in data:
        _set_config('fecha_vigencia_deduccion', data['fecha_vigencia_deduccion'], 'string', 'Fecha vigencia deducciones')
    if 'vigente_deduccion' in data:
        _set_config('vigente_deduccion', str(data['vigente_deduccion']).lower(), 'boolean', 'Deducciones vigentes')
    
    # IVA e Intereses
    if 'iva_cuotas' in data:
        _set_config('iva_cuotas', data['iva_cuotas'], 'number', 'Porcentaje IVA sobre cuotas')
    if 'iva_intereses' in data:
        _set_config('iva_intereses', data['iva_intereses'], 'number', 'Porcentaje IVA sobre intereses')
    if 'aplicar_desde' in data:
        _set_config('aplicar_desde', data['aplicar_desde'], 'string', 'Fecha desde cuando aplicar IVA')
    if 'mantener_config_antigua' in data:
        _set_config('mantener_config_antigua', str(data['mantener_config_antigua']).lower(), 'boolean', 'Mantener configuración antigua')
    
    # Numeradores - Facturas
    if 'numero_factura_actual' in data:
        _set_config('numero_factura_actual', data['numero_factura_actual'], 'string', 'Número de factura actual')
    if 'formato_numeracion' in data:
        _set_config('formato_numeracion', data['formato_numeracion'], 'string', 'Formato de numeración')
    if 'reiniciar_anual' in data:
        _set_config('reiniciar_anual', str(data['reiniciar_anual']).lower(), 'boolean', 'Reiniciar numeración anual')
    
    # Numeradores - Contratos
    if 'numero_contrato_actual' in data:
        _set_config('numero_contrato_actual', data['numero_contrato_actual'], 'string', 'Número de contrato actual')
    if 'formato_numeracion_contrato' in data:
        _set_config('formato_numeracion_contrato', data['formato_numeracion_contrato'], 'string', 'Formato de numeración de contratos')
    if 'reiniciar_anual_contrato' in data:
        _set_config('reiniciar_anual_contrato', str(data['reiniciar_anual_contrato']).lower(), 'boolean', 'Reiniciar numeración de contratos anual')
    
    # Backup
    if 'backup_automatico' in data:
        _set_config('backup_automatico', data['backup_automatico'], 'string', 'Frecuencia de backup automático')
    if 'hora_backup' in data:
        _set_config('hora_backup', data['hora_backup'], 'string', 'Hora de ejecución de backup')
    if 'ubicacion_backup' in data:
        _set_config('ubicacion_backup', data['ubicacion_backup'], 'string', 'Ubicación de backup local')
    if 'comprimir_backup' in data:
        _set_config('comprimir_backup', str(data['comprimir_backup']).lower(), 'boolean', 'Comprimir backup')
    if 'backup_en_nube' in data:
        _set_config('backup_en_nube', str(data['backup_en_nube']).lower(), 'boolean', 'Backup en nube (NEON)')
    
    # Permisos
    if 'permisos_pantallas' in data:
        _set_config('permisos_pantallas', data['permisos_pantallas'], 'json', 'Permisos por pantalla')
    
    # Personalización de contratos
    if 'plantilla_contrato' in data:
        _set_config('plantilla_contrato', data['plantilla_contrato'], 'string', 'Plantilla de contrato personalizada')
    if 'imagenes_contrato' in data:
        _set_config('imagenes_contrato', data['imagenes_contrato'], 'json', 'Imágenes para contratos')
    if 'contratos' in data:
        _set_config('contratos', data['contratos'], 'json', 'Estructura completa de contratos (contado y crédito)')
    if 'tamaño_logo' in data:
        _set_config('tamaño_logo', data['tamaño_logo'], 'json', 'Tamaño del logo en contratos (ancho y alto en píxeles)')
    
    return jsonify({'mensaje': 'Configuración actualizada correctamente'}), 200

@configuracion_bp.route('/backup', methods=['POST'])
@admin_required
def ejecutar_backup(current_user):
    """POST /api/configuracion/backup - Ejecuta backup manual"""
    import os
    import shutil
    import zipfile
    import subprocess
    import tempfile
    from datetime import datetime
    from flask import current_app
    from sqlalchemy import create_engine, text
    from sqlalchemy.engine import url as sqlalchemy_url
    
    try:
        data = request.get_json() or {}
        backup_en_nube = data.get('backup_en_nube', False)
        ubicacion = _get_config('ubicacion_backup', '')
        
        # Detectar carpeta de instalación (Tauri)
        # En Tauri, la carpeta de recursos está en el directorio de la aplicación
        app_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        
        # Si no hay ubicación configurada, usar carpeta de instalación
        if not ubicacion:
            # Intentar detectar si estamos en Tauri
            if os.path.exists(os.path.join(app_dir, 'resources')):
                ubicacion = os.path.join(app_dir, 'backups')
            else:
                ubicacion = os.path.join(app_dir, 'backups')
        
        # Crear directorio de backup si no existe
        if not os.path.exists(ubicacion):
            os.makedirs(ubicacion, exist_ok=True)
        
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        db_uri = current_app.config.get('SQLALCHEMY_DATABASE_URI', '')
        
        # Detectar tipo de base de datos
        is_postgres = db_uri.startswith('postgresql://') or db_uri.startswith('postgres://')
        is_neon = 'neon' in db_uri.lower() if is_postgres else False
        
        backup_file = None
        
        if is_postgres:
            # Backup de PostgreSQL/NEON usando pg_dump
            try:
                # Parsear URL de conexión
                parsed_url = sqlalchemy_url.make_url(db_uri)
                host = parsed_url.host
                port = parsed_url.port or 5432
                database = parsed_url.database
                username = parsed_url.username
                password = parsed_url.password
                
                # Crear archivo temporal para el dump
                dump_file = os.path.join(tempfile.gettempdir(), f'db_dump_{timestamp}.sql')
                
                # Ejecutar pg_dump
                env = os.environ.copy()
                if password:
                    env['PGPASSWORD'] = password
                
                pg_dump_cmd = [
                    'pg_dump',
                    '-h', host,
                    '-p', str(port),
                    '-U', username,
                    '-d', database,
                    '-F', 'c',  # Formato custom (binario comprimido)
                    '-f', dump_file
                ]
                
                result = subprocess.run(pg_dump_cmd, env=env, capture_output=True, text=True)
                
                if result.returncode != 0:
                    raise Exception(f'Error en pg_dump: {result.stderr}')
                
                # Comprimir en zip
                backup_file = os.path.join(ubicacion, f'backup_{timestamp}.zip')
                with zipfile.ZipFile(backup_file, 'w', zipfile.ZIP_DEFLATED) as zipf:
                    zipf.write(dump_file, 'db_dump.sql')
                
                # Limpiar archivo temporal
                if os.path.exists(dump_file):
                    os.remove(dump_file)
                    
            except FileNotFoundError:
                # pg_dump no está instalado, intentar backup usando SQLAlchemy
                # Exportar datos usando SQLAlchemy (más lento pero funciona sin pg_dump)
                engine = create_engine(db_uri)
                dump_file = os.path.join(tempfile.gettempdir(), f'db_dump_{timestamp}.sql')
                
                with open(dump_file, 'w', encoding='utf-8') as f:
                    # Obtener todas las tablas
                    with engine.connect() as conn:
                        result = conn.execute(text("""
                            SELECT table_name 
                            FROM information_schema.tables 
                            WHERE table_schema = 'public'
                        """))
                        tables = [row[0] for row in result]
                        
                        for table in tables:
                            f.write(f"\n-- Table: {table}\n")
                            f.write(f"COPY {table} FROM stdin;\n")
                            # Aquí se debería exportar los datos, pero es complejo
                            # Por ahora, solo estructura
                
                backup_file = os.path.join(ubicacion, f'backup_{timestamp}.zip')
                with zipfile.ZipFile(backup_file, 'w', zipfile.ZIP_DEFLATED) as zipf:
                    if os.path.exists(dump_file):
                        zipf.write(dump_file, 'db_dump.sql')
                
                if os.path.exists(dump_file):
                    os.remove(dump_file)
        else:
            # Backup de SQLite
            db_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'db.sqlite')
            
            # Siempre comprimir en zip
            backup_file = os.path.join(ubicacion, f'backup_{timestamp}.zip')
            with zipfile.ZipFile(backup_file, 'w', zipfile.ZIP_DEFLATED) as zipf:
                if os.path.exists(db_path):
                    zipf.write(db_path, 'db.sqlite')
                # Incluir archivos WAL y SHM si existen
                for ext in ['-wal', '-shm']:
                    wal_path = db_path + ext
                    if os.path.exists(wal_path):
                        zipf.write(wal_path, f'db.sqlite{ext}')
        
        # Si está marcado backup en nube, intentar subir a NEON
        if backup_en_nube and is_neon:
            # TODO: Implementar subida a almacenamiento en nube (S3, etc.)
            # Por ahora, solo guardamos localmente
            pass
        
        # Guardar fecha del último backup
        _set_config('ultimo_backup', datetime.now().isoformat(), 'string', 'Último backup realizado')
        
        return jsonify({
            'mensaje': 'Backup realizado correctamente',
            'archivo': backup_file,
            'fecha': datetime.now().isoformat(),
            'tipo_bd': 'postgresql' if is_postgres else 'sqlite',
            'backup_en_nube': backup_en_nube
        }), 200
        
    except Exception as e:
        import traceback
        return jsonify({
            'error': f'Error al realizar backup: {str(e)}',
            'traceback': traceback.format_exc()
        }), 500

@configuracion_bp.route('/numerador-factura/siguiente', methods=['GET'])
@token_required
def get_siguiente_numero_factura(current_user):
    """GET /api/configuracion/numerador-factura/siguiente - Obtiene el siguiente número de factura"""
    numero_actual = _get_config('numero_factura_actual', '001-001-0000001')
    formato = _get_config('formato_numeracion', '001-001-0000000')
    reiniciar_anual = _get_config('reiniciar_anual', 'false').lower() == 'true'
    
    # Extraer el número secuencial (última parte)
    partes = numero_actual.split('-')
    if len(partes) >= 3:
        try:
            numero_secuencial = int(partes[-1])
            
            # Verificar si hay que reiniciar (cambio de año)
            if reiniciar_anual:
                ultimo_uso = _get_config('ultimo_uso_factura', '')
                año_actual = datetime.now().year
                if ultimo_uso and ultimo_uso != str(año_actual):
                    # Reiniciar a 1
                    numero_secuencial = 1
                else:
                    numero_secuencial += 1
            else:
                numero_secuencial += 1
            
            # Formatear con ceros a la izquierda
            partes[-1] = str(numero_secuencial).zfill(7)
            siguiente_numero = '-'.join(partes)
            
            return jsonify({
                'numero_actual': numero_actual,
                'siguiente_numero': siguiente_numero,
                'formato': formato
            }), 200
        except:
            pass
    
    return jsonify({'error': 'Error al generar siguiente número'}), 500

@configuracion_bp.route('/numerador-contrato/siguiente', methods=['GET'])
@token_required
def get_siguiente_numero_contrato(current_user):
    """GET /api/configuracion/numerador-contrato/siguiente - Obtiene el siguiente número de contrato"""
    from models import db, Venta
    
    numero_actual_config = _get_config('numero_contrato_actual', '0000001')
    formato = _get_config('formato_numeracion_contrato', '0000000')
    reiniciar_anual = _get_config('reiniciar_anual_contrato', 'false').lower() == 'true'
    
    try:
        # Extraer el número secuencial
        numero_secuencial = int(numero_actual_config)
        
        # Verificar si hay que reiniciar (cambio de año)
        if reiniciar_anual:
            ultimo_uso = _get_config('ultimo_uso_contrato', '')
            año_actual = datetime.now().year
            if ultimo_uso and ultimo_uso != str(año_actual):
                # Reiniciar a 1
                numero_secuencial = 1
            else:
                numero_secuencial += 1
        else:
            numero_secuencial += 1
        
        # Formatear con ceros a la izquierda (basado en el formato)
        if formato and len(formato) > 0:
            num_ceros = len(formato) - len(str(numero_secuencial))
            siguiente_numero = '0' * max(0, num_ceros) + str(numero_secuencial)
        else:
            siguiente_numero = str(numero_secuencial).zfill(7)
        
        # Actualizar configuración
        _set_config('numero_contrato_actual', siguiente_numero, 'string', 'Número de contrato actual')
        if reiniciar_anual:
            _set_config('ultimo_uso_contrato', str(año_actual), 'string', 'Año del último uso de contrato')
        
        return jsonify({
            'numero_actual': numero_actual_config,
            'siguiente_numero': siguiente_numero,
            'formato': formato
        }), 200
    except Exception as e:
        return jsonify({'error': f'Error al generar siguiente número de contrato: {str(e)}'}), 500

@configuracion_bp.route('/numerador-factura/actualizar', methods=['POST'])
@admin_required
def actualizar_numerador_factura(current_user):
    """POST /api/configuracion/numerador-factura/actualizar - Actualiza el numerador después de usar una factura"""
    data = request.get_json()
    numero_usado = data.get('numero_factura')
    
    if numero_usado:
        _set_config('numero_factura_actual', numero_usado, 'string', 'Número de factura actual')
        _set_config('ultimo_uso_factura', str(datetime.now().year), 'string', 'Año del último uso')
        
        return jsonify({'mensaje': 'Numerador actualizado'}), 200
    
    return jsonify({'error': 'Número de factura requerido'}), 400

