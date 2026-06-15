from flask import Blueprint, request, jsonify
from models import db, ConfiguracionSistema, Pais
from auth import token_required, admin_required
from datetime import datetime
import json
import os
import logging

configuracion_bp = Blueprint('configuracion', __name__, url_prefix='/api/configuracion')
logger = logging.getLogger(__name__)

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
        'tamaño_logo': get_config_value('tamaño_logo', {'ancho': 80, 'alto': 80}),  # Tamaño del logo en píxeles (ancho y alto)
        # Diseño de factura preimpresa (bloques posicionables en el front)
        'layout_factura': get_config_value('layout_factura', []) or [],
        'factura_separacion_duplicado_cm': float(get_config_value('factura_separacion_duplicado_cm', 0) or 0),
        'factura_ancho_cm': float(get_config_value('factura_ancho_cm', 21.2) or 21.2),
        'factura_alto_cm': float(get_config_value('factura_alto_cm', 15) or 15),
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
                'tamaño_logo': {'ancho': 80, 'alto': 80},
                'layout_factura': [],
                'factura_separacion_duplicado_cm': 0.0,
                'factura_ancho_cm': 21.2,
                'factura_alto_cm': 15.0,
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
    if 'layout_factura' in data:
        _set_config('layout_factura', data['layout_factura'], 'json', 'Posición y estilo de campos en factura preimpresa')
    if 'factura_separacion_duplicado_cm' in data:
        try:
            v = float(data['factura_separacion_duplicado_cm'])
        except (TypeError, ValueError):
            return jsonify({'error': 'factura_separacion_duplicado_cm debe ser un número'}), 400
        v = max(0.0, min(v, 20.0))
        _set_config(
            'factura_separacion_duplicado_cm',
            v,
            'number',
            'Separación vertical entre copias duplicadas en factura (cm)',
        )
    if 'factura_ancho_cm' in data:
        try:
            v = float(data['factura_ancho_cm'])
        except (TypeError, ValueError):
            return jsonify({'error': 'factura_ancho_cm debe ser un número'}), 400
        v = max(8.0, min(v, 50.0))
        _set_config(
            'factura_ancho_cm',
            v,
            'number',
            'Ancho de cada copia de factura preimpresa (cm)',
        )
    if 'factura_alto_cm' in data:
        try:
            v = float(data['factura_alto_cm'])
        except (TypeError, ValueError):
            return jsonify({'error': 'factura_alto_cm debe ser un número'}), 400
        v = max(5.0, min(v, 40.0))
        _set_config(
            'factura_alto_cm',
            v,
            'number',
            'Alto de cada copia de factura preimpresa (cm)',
        )
    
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

@configuracion_bp.route('/restore', methods=['POST'])
@admin_required
def restaurar_backup(current_user):
    """POST /api/configuracion/restore - Restaura base de datos desde un backup"""
    import os
    import zipfile
    import shutil
    from flask import current_app
    
    try:
        # Verificar que se subió un archivo
        if 'backup_file' not in request.files:
            return jsonify({'error': 'No se proporcionó archivo de backup'}), 400
        
        archivo = request.files['backup_file']
        
        if archivo.filename == '':
            return jsonify({'error': 'No se seleccionó ningún archivo'}), 400
        
        if not archivo.filename.endswith('.zip'):
            return jsonify({'error': 'El archivo debe ser un backup en formato ZIP'}), 400
        
        # Obtener ruta de la base de datos
        db_uri = current_app.config.get('SQLALCHEMY_DATABASE_URI', '')
        
        # Solo restaurar si es SQLite
        if not db_uri.startswith('sqlite:///'):
            return jsonify({'error': 'La restauración solo está disponible para SQLite'}), 400
        
        # Extraer ruta del archivo SQLite
        db_path = db_uri.replace('sqlite:///', '')
        if not os.path.isabs(db_path):
            app_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            db_path = os.path.join(app_dir, db_path)
        
        # Crear directorio temporal para extraer el backup
        import tempfile
        temp_dir = tempfile.mkdtemp()
        
        try:
            # Guardar archivo temporalmente
            backup_temp = os.path.join(temp_dir, archivo.filename)
            archivo.save(backup_temp)
            
            # Extraer el ZIP
            with zipfile.ZipFile(backup_temp, 'r') as zipf:
                # Verificar que contiene db.sqlite
                if 'db.sqlite' not in zipf.namelist():
                    return jsonify({'error': 'El archivo de backup no contiene db.sqlite'}), 400
                
                # Hacer backup de la base de datos actual antes de restaurar
                timestamp_respaldo = datetime.now().strftime('%Y%m%d_%H%M%S')
                if os.path.exists(db_path):
                    respaldo_actual = f"{db_path}.respaldo_antes_restore_{timestamp_respaldo}"
                    shutil.copy2(db_path, respaldo_actual)
                    print(f"[RESTORE] Respaldo de BD actual creado: {respaldo_actual}")
                
                # Extraer archivos del backup
                zipf.extractall(temp_dir)
                
                # Copiar db.sqlite a la ubicación final
                db_temp = os.path.join(temp_dir, 'db.sqlite')
                if os.path.exists(db_temp):
                    # Cerrar todas las conexiones a la BD antes de reemplazar
                    db.session.close()
                    
                    # Reemplazar la base de datos
                    shutil.copy2(db_temp, db_path)
                    
                    # Eliminar archivos WAL y SHM si existen (para empezar limpio)
                    for ext in ['-wal', '-shm']:
                        wal_path = db_path + ext
                        if os.path.exists(wal_path):
                            try:
                                os.remove(wal_path)
                            except:
                                pass
                    
                    # Si el backup incluye archivos WAL/SHM, copiarlos también
                    for ext in ['-wal', '-shm']:
                        wal_temp = os.path.join(temp_dir, f'db.sqlite{ext}')
                        if os.path.exists(wal_temp):
                            shutil.copy2(wal_temp, db_path + ext)
            
            return jsonify({
                'mensaje': 'Backup restaurado correctamente',
                'fecha': datetime.now().isoformat(),
                'respaldo_anterior': f"db.sqlite.respaldo_antes_restore_{timestamp_respaldo}"
            }), 200
            
        finally:
            # Limpiar directorio temporal
            try:
                shutil.rmtree(temp_dir)
            except:
                pass
        
    except zipfile.BadZipFile:
        return jsonify({'error': 'El archivo no es un ZIP válido'}), 400
    except Exception as e:
        import traceback
        return jsonify({
            'error': f'Error al restaurar backup: {str(e)}',
            'traceback': traceback.format_exc()
        }), 500

@configuracion_bp.route('/backup/programar-tarea', methods=['POST'])
@admin_required
def programar_tarea_backup(current_user):
    """POST /api/configuracion/backup/programar-tarea - Crea o actualiza la tarea programada de Windows"""
    import subprocess
    import sys
    import platform
    import logging
    
    logger = logging.getLogger(__name__)
    
    try:
        # Solo disponible en Windows
        if platform.system() != 'Windows':
            return jsonify({
                'error': 'La programación de tareas solo está disponible en Windows',
                'sistema': platform.system()
            }), 400
        
        # Obtener configuración de backup
        frecuencia = _get_config('backup_automatico', 'diario')
        hora_backup = _get_config('hora_backup', '02:00')
        ubicacion_backup = _get_config('ubicacion_backup', '')
        
        logger.info(f"[BACKUP_TAREA] Configuración: frecuencia={frecuencia}, hora={hora_backup}, ubicacion={ubicacion_backup}")
        
        # Nombre de la tarea
        task_name = 'SGA-Loteamiento-Backup'
        
        # Si frecuencia es "manual", eliminar la tarea programada
        if frecuencia == 'manual':
            try:
                # Usar PowerShell para eliminar
                ps_delete = f'Unregister-ScheduledTask -TaskName "{task_name}" -Confirm:$false -ErrorAction SilentlyContinue'
                subprocess.run(
                    ['powershell', '-ExecutionPolicy', 'Bypass', '-Command', ps_delete],
                    capture_output=True,
                    text=True
                )
            except Exception as del_err:
                logger.warning(f"[BACKUP_TAREA] No se pudo eliminar tarea: {del_err}")
            
            return jsonify({
                'mensaje': 'Tarea programada eliminada (modo manual seleccionado)',
                'frecuencia': frecuencia
            }), 200
        
        # Obtener rutas
        backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        backup_script = os.path.join(backend_dir, 'backup_standalone.py')
        db_path = os.path.join(backend_dir, 'db.sqlite')
        
        # Verificar que el script existe
        if not os.path.exists(backup_script):
            return jsonify({
                'error': f'No se encontró el script de backup',
                'detalle': 'El archivo backup_standalone.py debe existir en la carpeta backend'
            }), 400
        
        # Si no hay ubicación configurada, usar carpeta de backups
        if not ubicacion_backup:
            ubicacion_backup = os.path.join(backend_dir, 'backups')
        
        # Asegurar que el directorio de backups existe
        if not os.path.exists(ubicacion_backup):
            os.makedirs(ubicacion_backup, exist_ok=True)
        
        # Obtener la ruta de Python
        python_exe = sys.executable
        
        # Usar pythonw para que no muestre ventana
        pythonw_exe = python_exe.replace('python.exe', 'pythonw.exe')
        if not os.path.exists(pythonw_exe):
            pythonw_exe = python_exe
        
        # SOLUCIÓN: Crear archivo .bat en ubicación corta para evitar límite de schtasks
        # Usar carpeta del usuario que tiene ruta más corta
        user_home = os.path.expanduser('~')
        sga_folder = os.path.join(user_home, '.sga-backup')
        if not os.path.exists(sga_folder):
            os.makedirs(sga_folder, exist_ok=True)
        
        bat_file = os.path.join(sga_folder, 'backup.bat')
        bat_content = f'''@echo off
cd /d "{backend_dir}"
"{pythonw_exe}" "{backup_script}" --db-path "{db_path}" --output-dir "{ubicacion_backup}"
'''
        
        with open(bat_file, 'w', encoding='utf-8') as f:
            f.write(bat_content)
        
        logger.info(f"[BACKUP_TAREA] Archivo BAT creado: {bat_file}")
        
        # Usar PowerShell para crear la tarea (sin límites de longitud)
        hora_parts = hora_backup.split(':')
        hora = hora_parts[0] if hora_parts else '02'
        minuto = hora_parts[1] if len(hora_parts) > 1 else '00'
        
        # Mapear frecuencia a trigger de PowerShell
        if frecuencia == 'diario':
            trigger_ps = f'New-ScheduledTaskTrigger -Daily -At "{hora}:{minuto}"'
        elif frecuencia == 'semanal':
            trigger_ps = f'New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At "{hora}:{minuto}"'
        elif frecuencia == 'mensual':
            trigger_ps = f'New-ScheduledTaskTrigger -Weekly -WeeksInterval 4 -DaysOfWeek Monday -At "{hora}:{minuto}"'
        else:
            trigger_ps = f'New-ScheduledTaskTrigger -Daily -At "{hora}:{minuto}"'
        
        # Script PowerShell para crear la tarea
        ps_script = f'''
$taskName = "{task_name}"
$batPath = "{bat_file.replace(chr(92), chr(92)+chr(92))}"

# Eliminar tarea existente si existe
Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue

# Crear acción
$action = New-ScheduledTaskAction -Execute $batPath

# Crear trigger
$trigger = {trigger_ps}

# Crear configuración
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable

# Registrar tarea
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Description "Backup automático de SGA Loteamiento"
'''
        
        logger.info(f"[BACKUP_TAREA] Ejecutando PowerShell para crear tarea")
        
        result = subprocess.run(
            ['powershell', '-ExecutionPolicy', 'Bypass', '-Command', ps_script],
            capture_output=True,
            text=True
        )
        
        logger.info(f"[BACKUP_TAREA] Resultado: code={result.returncode}, stdout={result.stdout}, stderr={result.stderr}")
        
        # PowerShell puede retornar 0 incluso con errores, verificar stderr
        if result.returncode == 0 and 'error' not in result.stderr.lower():
            _set_config('tarea_backup_programada', 'true', 'boolean', 'Tarea de backup programada en Windows')
            _set_config('fecha_programacion_backup', datetime.now().isoformat(), 'string', 'Fecha de última programación')
            
            return jsonify({
                'mensaje': 'Tarea programada creada correctamente',
                'tarea': task_name,
                'frecuencia': frecuencia,
                'hora': hora_backup,
                'ubicacion': ubicacion_backup,
                'archivo_bat': bat_file
            }), 200
        else:
            error_msg = result.stderr or result.stdout or 'Error desconocido'
            
            if 'Access' in error_msg or 'denied' in error_msg or 'Acceso' in error_msg:
                return jsonify({
                    'error': 'Se requieren permisos de administrador',
                    'detalle': 'Ejecute la aplicación como administrador para crear la tarea programada',
                    'stderr': error_msg
                }), 403
            
            return jsonify({
                'error': f'Error al crear la tarea programada',
                'detalle': error_msg,
                'returncode': result.returncode
            }), 500
            
    except Exception as e:
        import traceback
        error_trace = traceback.format_exc()
        logger.error(f"[BACKUP_TAREA] Excepción: {e}")
        logger.error(error_trace)
        return jsonify({
            'error': f'Error al programar tarea: {str(e)}',
            'traceback': error_trace
        }), 500


def _query_scheduled_task_windows(task_name):
    """
    Consulta si existe la tarea programada en Windows.
    Usa ruta completa a schtasks y encoding correcto para funcionar desde la app instalada (Tauri).
    """
    import subprocess
    import sys
    
    # Ruta completa a schtasks (en app instalada el PATH puede estar vacío)
    schtasks_exe = 'schtasks.exe'
    for candidate in (os.environ.get('SystemRoot'), 'C:\\Windows', 'C:/Windows'):
        if candidate:
            path = os.path.join(candidate, 'System32', 'schtasks.exe')
            if os.path.isfile(path):
                schtasks_exe = path
                break
    
    args = [schtasks_exe, '/query', '/tn', task_name, '/fo', 'LIST', '/v']
    # No usar CREATE_NO_WINDOW: schtasks puede no escribir en stdout si no hay consola
    creationflags = 0

    # Encoding Windows (español suele ser cp1252)
    encoding = 'cp1252' if sys.platform == 'win32' else 'utf-8'

    try:
        result = subprocess.run(
            args,
            capture_output=True,
            timeout=10,
            creationflags=creationflags,
        )
    except (FileNotFoundError, subprocess.TimeoutExpired):
        # Fallback: ejecutar vía cmd para tener PATH completo
        result = subprocess.run(
            ['cmd', '/c', 'schtasks', '/query', '/tn', task_name, '/fo', 'LIST', '/v'],
            capture_output=True,
            timeout=10,
            creationflags=creationflags,
        )
    
    if result.returncode != 0:
        stderr = result.stderr.decode(encoding, errors='replace') if result.stderr else ''
        logger.warning(
            '[backup/estado-tarea] schtasks returncode=%s stderr=%r',
            result.returncode, stderr[:500]
        )
        return None

    try:
        output = result.stdout.decode(encoding, errors='replace')
    except Exception as e:
        logger.warning('[backup/estado-tarea] decode error: %s', e)
        return None

    if not output.strip():
        # stdout vacío con returncode 0: intentar vía cmd (mejor contexto de consola)
        logger.info('[backup/estado-tarea] stdout vacío, reintentando vía cmd')
        result = subprocess.run(
            ['cmd', '/c', 'schtasks', '/query', '/tn', task_name, '/fo', 'LIST', '/v'],
            capture_output=True,
            timeout=10,
            creationflags=0,
        )
        if result.returncode != 0 or not result.stdout:
            logger.warning('[backup/estado-tarea] cmd fallback: returncode=%s len(stdout)=%s',
                          result.returncode, len(result.stdout or b''))
            return None
        output = result.stdout.decode(encoding, errors='replace')
    
    # Parsear salida (español e inglés)
    proxima = ''
    ultima = ''
    estado = 'Listo'
    
    for line in output.split('\n'):
        line = line.strip()
        lower = line.lower()
        # Próxima ejecución (es: "Próxima vez de ejecución", en: "Next Run Time")
        if ('pr' in lower and 'ejecuci' in lower and 'xima' in lower) or ('next' in lower and 'run' in lower):
            parts = line.split(':', 1)
            if len(parts) > 1:
                proxima = parts[1].strip()
        # Última/Último tiempo de ejecución (es) o Last Run Time (en)
        elif ('ltim' in lower and 'ejecuci' in lower) or ('last' in lower and 'run' in lower):
            parts = line.split(':', 1)
            if len(parts) > 1:
                ultima = parts[1].strip()
                if not ultima or ultima in ('N/D', 'N/A') or 'nunca' in lower or 'never' in lower:
                    ultima = ''
        # Estado (es: "Estado", en: "Status")
        elif 'estado' in lower or ('status' in lower and ':' in line):
            parts = line.split(':', 1)
            if len(parts) > 1:
                estado = parts[1].strip()
    
    return {
        'existe': True,
        'nombre': task_name,
        'estado': estado,
        'proxima_ejecucion': proxima,
        'ultima_ejecucion': ultima,
        'resultado_ultimo': ''
    }


@configuracion_bp.route('/backup/estado-tarea', methods=['GET'])
@token_required
def estado_tarea_backup(current_user):
    """GET /api/configuracion/backup/estado-tarea - Obtiene el estado de la tarea programada"""
    import platform
    
    try:
        if platform.system() != 'Windows':
            return jsonify({
                'existe': False,
                'sistema': platform.system(),
                'mensaje': 'Las tareas programadas solo están disponibles en Windows'
            }), 200
        
        task_name = 'SGA-Loteamiento-Backup'
        # Probar con barra inicial primero (schtasks muestra "\SGA-Loteamiento-Backup") y luego sin barra
        for name in ('\\' + task_name, task_name):
            info = _query_scheduled_task_windows(name)
            if info:
                break
        else:
            info = None
        
        if info:
            return jsonify(info), 200
        
        return jsonify({
            'existe': False,
            'mensaje': 'La tarea programada no existe. Ejecute crear_tarea_backup.bat como Administrador.'
        }), 200
        
    except Exception as e:
        return jsonify({
            'existe': False,
            'error': str(e)
        }), 200


@configuracion_bp.route('/backup/editar-tarea', methods=['POST'])
@admin_required
def editar_tarea_backup(current_user):
    """POST /api/configuracion/backup/editar-tarea - Edita la hora/frecuencia de la tarea programada existente"""
    import subprocess
    import platform
    import logging
    
    logger = logging.getLogger(__name__)
    
    try:
        if platform.system() != 'Windows':
            return jsonify({
                'error': 'La edición de tareas solo está disponible en Windows'
            }), 400
        
        task_name = 'SGA-Loteamiento-Backup'
        
        # Obtener configuración de backup
        frecuencia = _get_config('backup_automatico', 'diario')
        hora_backup = _get_config('hora_backup', '02:00')
        
        logger.info(f"[EDITAR_TAREA] Editando tarea: frecuencia={frecuencia}, hora={hora_backup}")
        
        # Verificar que la tarea existe
        ps_check = f'Get-ScheduledTask -TaskName "{task_name}" -ErrorAction SilentlyContinue'
        check_result = subprocess.run(
            ['powershell', '-ExecutionPolicy', 'Bypass', '-Command', ps_check],
            capture_output=True,
            text=True
        )
        
        if task_name not in check_result.stdout:
            return jsonify({
                'error': 'La tarea no existe. Primero debe crearla ejecutando crear_tarea_backup.bat como administrador.',
                'existe': False
            }), 400
        
        # Parsear hora
        hora_parts = hora_backup.split(':')
        hora = hora_parts[0] if hora_parts else '02'
        minuto = hora_parts[1] if len(hora_parts) > 1 else '00'
        
        # Mapear frecuencia a trigger de PowerShell
        if frecuencia == 'diario':
            trigger_ps = f'New-ScheduledTaskTrigger -Daily -At "{hora}:{minuto}"'
        elif frecuencia == 'semanal':
            trigger_ps = f'New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At "{hora}:{minuto}"'
        elif frecuencia == 'mensual':
            trigger_ps = f'New-ScheduledTaskTrigger -Monthly -DaysOfMonth 1 -At "{hora}:{minuto}"'
        else:
            trigger_ps = f'New-ScheduledTaskTrigger -Daily -At "{hora}:{minuto}"'
        
        # Script PowerShell para actualizar solo el trigger
        ps_script = f'''
$taskName = "{task_name}"
$trigger = {trigger_ps}

# Actualizar el trigger de la tarea existente
Set-ScheduledTask -TaskName $taskName -Trigger $trigger
if ($?) {{
    @{{ success = $true; mensaje = "Tarea actualizada correctamente" }} | ConvertTo-Json
}} else {{
    @{{ success = $false; error = "No se pudo actualizar la tarea" }} | ConvertTo-Json
}}
'''
        
        result = subprocess.run(
            ['powershell', '-ExecutionPolicy', 'Bypass', '-Command', ps_script],
            capture_output=True,
            text=True
        )
        
        logger.info(f"[EDITAR_TAREA] Resultado: code={result.returncode}, stdout={result.stdout}, stderr={result.stderr}")
        
        if result.returncode == 0:
            try:
                response_data = json.loads(result.stdout.strip())
                if response_data.get('success'):
                    return jsonify({
                        'mensaje': 'Horario de backup actualizado correctamente',
                        'frecuencia': frecuencia,
                        'hora': hora_backup
                    }), 200
            except json.JSONDecodeError:
                pass
        
        # Si llegamos aquí, hubo un error
        error_msg = result.stderr or result.stdout or 'Error desconocido'
        
        if 'Access' in error_msg or 'denied' in error_msg or 'Acceso' in error_msg:
            return jsonify({
                'error': 'Se requieren permisos de administrador para editar la tarea',
                'detalle': 'Ejecute la aplicación como administrador'
            }), 403
        
        return jsonify({
            'error': f'Error al editar la tarea: {error_msg}'
        }), 500
        
    except Exception as e:
        import traceback
        logger.error(f"[EDITAR_TAREA] Excepción: {e}")
        logger.error(traceback.format_exc())
        return jsonify({
            'error': f'Error al editar tarea: {str(e)}'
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

