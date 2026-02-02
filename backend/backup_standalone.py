#!/usr/bin/env python3
"""
Script ejecutable independiente para realizar backups
Puede ejecutarse sin la aplicación principal
"""
import os
import sys
import shutil
import zipfile
import subprocess
import tempfile
from datetime import datetime
import argparse

def detect_database_type(db_uri):
    """Detecta el tipo de base de datos desde la URI"""
    if db_uri.startswith('postgresql://') or db_uri.startswith('postgres://'):
        return 'postgresql'
    elif db_uri.startswith('sqlite:///'):
        return 'sqlite'
    return 'unknown'

def backup_sqlite(db_path, backup_dir, timestamp):
    """Realiza backup de base de datos SQLite"""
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

def backup_postgresql(db_uri, backup_dir, timestamp):
    """Realiza backup de base de datos PostgreSQL/NEON"""
    try:
        from sqlalchemy.engine import url as sqlalchemy_url
        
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
        backup_file = os.path.join(backup_dir, f'backup_{timestamp}.zip')
        with zipfile.ZipFile(backup_file, 'w', zipfile.ZIP_DEFLATED) as zipf:
            zipf.write(dump_file, 'db_dump.sql')
        
        # Limpiar archivo temporal
        if os.path.exists(dump_file):
            os.remove(dump_file)
        
        return backup_file
        
    except FileNotFoundError:
        print("ERROR: pg_dump no está instalado. Instale PostgreSQL client tools.")
        sys.exit(1)
    except Exception as e:
        print(f"ERROR: {str(e)}")
        sys.exit(1)

def main():
    parser = argparse.ArgumentParser(description='Script de backup independiente')
    parser.add_argument('--db-uri', help='URI de conexión a la base de datos', 
                       default=os.getenv('DATABASE_URL', 'sqlite:///db.sqlite'))
    parser.add_argument('--output-dir', help='Directorio donde guardar el backup',
                       default=None)
    parser.add_argument('--db-path', help='Ruta al archivo SQLite (si aplica)',
                       default=None)
    
    args = parser.parse_args()
    
    # Determinar directorio de backup
    if args.output_dir:
        backup_dir = args.output_dir
    else:
        # Intentar usar carpeta de instalación
        script_dir = os.path.dirname(os.path.abspath(__file__))
        backup_dir = os.path.join(script_dir, 'backups')
    
    # Crear directorio si no existe
    if not os.path.exists(backup_dir):
        os.makedirs(backup_dir, exist_ok=True)
        print(f"Directorio de backup creado: {backup_dir}")
    
    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    db_type = detect_database_type(args.db_uri)
    
    try:
        if db_type == 'sqlite':
            # Para SQLite, usar ruta directa o extraer de URI
            if args.db_path:
                db_path = args.db_path
            else:
                # Extraer ruta de sqlite:///path
                db_path = args.db_uri.replace('sqlite:///', '')
                if not os.path.isabs(db_path):
                    # Ruta relativa, buscar en el directorio del script
                    script_dir = os.path.dirname(os.path.abspath(__file__))
                    db_path = os.path.join(script_dir, db_path)
                    
                    # Si no existe, intentar en resources (Tauri)
                    if not os.path.exists(db_path):
                        resources_path = os.path.join(script_dir, 'resources', 'db.sqlite')
                        if os.path.exists(resources_path):
                            db_path = resources_path
            
            if not os.path.exists(db_path):
                print(f"ERROR: No se encontro la base de datos en: {db_path}")
                sys.exit(1)
            
            backup_file = backup_sqlite(db_path, backup_dir, timestamp)
            print(f"✓ Backup SQLite realizado: {backup_file}")
            
            # Limpiar backups antiguos (mantener solo 30 días)
            limpiar_backups_antiguos(backup_dir, dias_retener=30)
            
        elif db_type == 'postgresql':
            backup_file = backup_postgresql(args.db_uri, backup_dir, timestamp)
            print(f"✓ Backup PostgreSQL realizado: {backup_file}")
            
        else:
            print(f"ERROR: Tipo de base de datos no soportado: {db_type}")
            sys.exit(1)
        
        print(f"✓ Backup completado exitosamente")
        print(f"  Archivo: {backup_file}")
        print(f"  Fecha: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        
    except Exception as e:
        print(f"ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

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
                        print(f"  Eliminado backup antiguo: {archivo} ({dias_antiguedad} días)")
                except Exception as e:
                    pass  # Ignorar errores al procesar archivos
        
        if archivos_eliminados > 0:
            print(f"  Limpieza completada: {archivos_eliminados} archivos eliminados")
            
    except Exception as e:
        pass  # Ignorar errores en la limpieza

if __name__ == '__main__':
    main()

