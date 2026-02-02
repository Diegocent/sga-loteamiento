"""
Sistema de backup automático programado
Ejecuta backups diarios a la hora configurada (por defecto 2 AM)
"""
import os
import sys
import threading
import time
import zipfile
import shutil
from datetime import datetime, time as dt_time, timedelta
from flask import current_app
from models import ConfiguracionSistema, db
import logging

logger = logging.getLogger(__name__)

def _get_config_value(clave, default=None):
    """Obtiene un valor de configuración desde la BD"""
    try:
        config = ConfiguracionSistema.query.filter_by(clave=clave).first()
        if config:
            if config.tipo == 'number':
                try:
                    return float(config.valor)
                except:
                    return default
            elif config.tipo == 'boolean':
                return str(config.valor).lower() in ('true', '1', 'yes')
            else:
                return config.valor
        return default
    except Exception as e:
        logger.warning(f"Error al obtener configuración {clave}: {e}")
        return default

def _set_config_value(clave, valor, tipo='string'):
    """Guarda un valor de configuración en la BD"""
    try:
        config = ConfiguracionSistema.query.filter_by(clave=clave).first()
        if not config:
            config = ConfiguracionSistema(clave=clave, valor=str(valor), tipo=tipo)
            db.session.add(config)
        else:
            config.valor = str(valor)
            config.tipo = tipo
        db.session.commit()
    except Exception as e:
        logger.error(f"Error al guardar configuración {clave}: {e}")
        db.session.rollback()

def backup_sqlite_file(db_path, backup_dir, timestamp):
    """Realiza backup de archivo SQLite"""
    try:
        backup_file = os.path.join(backup_dir, f'backup_{timestamp}.zip')
        
        with zipfile.ZipFile(backup_file, 'w', zipfile.ZIP_DEFLATED) as zipf:
            if os.path.exists(db_path):
                zipf.write(db_path, 'db.sqlite')
            # Incluir archivos WAL y SHM si existen
            for ext in ['-wal', '-shm']:
                wal_path = db_path + ext
                if os.path.exists(wal_path):
                    zipf.write(wal_path, f'db.sqlite{ext}')
        
        return backup_file
    except Exception as e:
        logger.error(f"Error al realizar backup SQLite: {e}")
        raise

def ejecutar_backup_automatico():
    """Ejecuta un backup automático"""
    try:
        with current_app.app_context():
            # Obtener configuración
            backup_automatico = _get_config_value('backup_automatico', 'diario')
            hora_backup = _get_config_value('hora_backup', '02:00')
            ubicacion_backup = _get_config_value('ubicacion_backup', '')
            comprimir_backup = _get_config_value('comprimir_backup', True)
            
            # Si el backup automático está desactivado, no hacer nada
            if backup_automatico == 'desactivado' or backup_automatico == 'none':
                logger.info("[BACKUP] Backup automático desactivado")
                return
            
            # Obtener ruta de la base de datos
            db_uri = current_app.config.get('SQLALCHEMY_DATABASE_URI', '')
            
            # Solo hacer backup si es SQLite
            if not db_uri.startswith('sqlite:///'):
                logger.info("[BACKUP] Backup automático solo disponible para SQLite")
                return
            
            # Extraer ruta del archivo SQLite
            db_path = db_uri.replace('sqlite:///', '')
            if not os.path.isabs(db_path):
                # Ruta relativa, buscar en el directorio del backend
                backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
                db_path = os.path.join(backend_dir, db_path)
            
            # Determinar directorio de backup
            if ubicacion_backup and ubicacion_backup.strip():
                backup_dir = ubicacion_backup.strip()
            else:
                # Por defecto: usar directorio de instalación
                backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
                backup_dir = os.path.join(backend_dir, 'backups')
            
            # Crear directorio de backup si no existe
            if not os.path.exists(backup_dir):
                os.makedirs(backup_dir, exist_ok=True)
                logger.info(f"[BACKUP] Directorio de backup creado: {backup_dir}")
            
            # Generar timestamp
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            
            # Realizar backup
            logger.info(f"[BACKUP] Iniciando backup automático...")
            logger.info(f"[BACKUP] Base de datos: {db_path}")
            logger.info(f"[BACKUP] Destino: {backup_dir}")
            
            backup_file = backup_sqlite_file(db_path, backup_dir, timestamp)
            
            # Guardar fecha del último backup
            _set_config_value('ultimo_backup', datetime.now().isoformat(), 'string')
            
            # Limpiar backups antiguos (mantener solo los últimos 30 días)
            limpiar_backups_antiguos(backup_dir, dias_retener=30)
            
            logger.info(f"[BACKUP] Backup completado exitosamente: {backup_file}")
            print(f"[BACKUP] Backup automático completado: {backup_file}")
            
    except Exception as e:
        logger.error(f"[BACKUP] Error al ejecutar backup automático: {e}")
        import traceback
        logger.error(traceback.format_exc())

def limpiar_backups_antiguos(backup_dir, dias_retener=30):
    """Elimina backups más antiguos que el número de días especificado"""
    try:
        if not os.path.exists(backup_dir):
            return
        
        ahora = datetime.now()
        archivos_eliminados = 0
        
        for archivo in os.listdir(backup_dir):
            if archivo.startswith('backup_') and archivo.endswith('.zip'):
                ruta_archivo = os.path.join(backup_dir, archivo)
                try:
                    # Extraer fecha del nombre del archivo (backup_YYYYMMDD_HHMMSS.zip)
                    fecha_str = archivo.replace('backup_', '').replace('.zip', '')
                    fecha_backup = datetime.strptime(fecha_str, '%Y%m%d_%H%M%S')
                    
                    # Calcular días de antigüedad
                    dias_antiguedad = (ahora - fecha_backup).days
                    
                    if dias_antiguedad > dias_retener:
                        os.remove(ruta_archivo)
                        archivos_eliminados += 1
                        logger.info(f"[BACKUP] Eliminado backup antiguo: {archivo} ({dias_antiguedad} días)")
                except Exception as e:
                    logger.warning(f"[BACKUP] Error al procesar archivo {archivo}: {e}")
        
        if archivos_eliminados > 0:
            logger.info(f"[BACKUP] Limpieza completada: {archivos_eliminados} archivos eliminados")
            
    except Exception as e:
        logger.error(f"[BACKUP] Error al limpiar backups antiguos: {e}")

def parse_hora(hora_str):
    """Parsea una hora en formato 'HH:MM' a objeto time"""
    try:
        partes = hora_str.split(':')
        if len(partes) == 2:
            return dt_time(int(partes[0]), int(partes[1]))
        return dt_time(2, 0)  # Por defecto 2 AM
    except:
        return dt_time(2, 0)  # Por defecto 2 AM

def scheduler_backup_loop(app):
    """Loop principal del scheduler de backups"""
    logger.info("[BACKUP] Iniciando scheduler de backups automáticos")
    
    while True:
        try:
            with app.app_context():
                # Obtener configuración
                backup_automatico = _get_config_value('backup_automatico', 'diario')
                hora_backup_str = _get_config_value('hora_backup', '02:00')
                hora_backup = parse_hora(hora_backup_str)
                
                # Si está desactivado, esperar y verificar de nuevo
                if backup_automatico == 'desactivado' or backup_automatico == 'none':
                    time.sleep(3600)  # Esperar 1 hora y verificar de nuevo
                    continue
                
                # Obtener hora actual
                ahora = datetime.now()
                hora_actual = ahora.time()
                
                # Calcular tiempo hasta la próxima ejecución
                if hora_actual < hora_backup:
                    # La hora de backup es hoy
                    proxima_ejecucion = datetime.combine(ahora.date(), hora_backup)
                else:
                    # La hora de backup es mañana
                    proxima_ejecucion = datetime.combine(
                        (ahora + timedelta(days=1)).date(),
                        hora_backup
                    )
                
                segundos_hasta_ejecucion = (proxima_ejecucion - ahora).total_seconds()
                
                logger.info(f"[BACKUP] Próximo backup programado para: {proxima_ejecucion.strftime('%Y-%m-%d %H:%M:%S')}")
                logger.info(f"[BACKUP] Esperando {segundos_hasta_ejecucion / 3600:.1f} horas...")
                
                # Esperar hasta la hora de backup (verificar cada minuto)
                while segundos_hasta_ejecucion > 0:
                    tiempo_espera = min(60, segundos_hasta_ejecucion)  # Esperar máximo 1 minuto
                    time.sleep(tiempo_espera)
                    segundos_hasta_ejecucion -= tiempo_espera
                
                # Ejecutar backup
                logger.info("[BACKUP] Hora de backup alcanzada, ejecutando...")
                ejecutar_backup_automatico()
                
                # Si es diario, esperar hasta mañana
                if backup_automatico == 'diario':
                    # Esperar 1 hora adicional para evitar ejecuciones múltiples
                    time.sleep(3600)
                
        except Exception as e:
            logger.error(f"[BACKUP] Error en scheduler de backups: {e}")
            import traceback
            logger.error(traceback.format_exc())
            # Esperar 1 hora antes de reintentar
            time.sleep(3600)

def iniciar_scheduler_backup(app):
    """Inicia el thread del scheduler de backups"""
    try:
        thread = threading.Thread(
            target=scheduler_backup_loop,
            args=(app,),
            daemon=True,
            name="BackupScheduler"
        )
        thread.start()
        logger.info("[BACKUP] Scheduler de backups iniciado")
        print("[BACKUP] Sistema de backup automático iniciado (por defecto: 2 AM diario)")
    except Exception as e:
        logger.error(f"[BACKUP] Error al iniciar scheduler de backups: {e}")

