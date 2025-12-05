#!/usr/bin/env python3
"""
Script de instalación de base de datos PostgreSQL
- Detecta si PostgreSQL está instalado
- Crea la base de datos si no existe
- Crea todas las tablas según los modelos
- Inserta usuario admin por defecto si no existe
"""
import os
import sys
import subprocess
import platform

# Agregar el directorio actual al path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import create_engine, text, inspect
from sqlalchemy.exc import OperationalError, ProgrammingError

def check_postgresql_installed():
    """Verifica si PostgreSQL está instalado en el sistema"""
    try:
        # Intentar ejecutar psql
        result = subprocess.run(
            ['psql', '--version'],
            capture_output=True,
            text=True,
            timeout=5
        )
        if result.returncode == 0:
            print(f"✓ PostgreSQL encontrado: {result.stdout.strip()}")
            return True
    except (FileNotFoundError, subprocess.TimeoutExpired):
        pass
    
    # En Windows, también verificar en ubicaciones comunes
    if platform.system() == 'Windows':
        common_paths = [
            r'C:\Program Files\PostgreSQL',
            r'C:\Program Files (x86)\PostgreSQL',
        ]
        for path in common_paths:
            if os.path.exists(path):
                print(f"✓ PostgreSQL encontrado en: {path}")
                return True
    
    return False

def check_postgresql_running():
    """Verifica si el servicio de PostgreSQL está corriendo"""
    try:
        if platform.system() == 'Windows':
            # En Windows, buscar servicios de PostgreSQL
            try:
                # Listar todos los servicios y buscar PostgreSQL
                result = subprocess.run(
                    ['sc', 'query', 'type=', 'service', 'state=', 'all'],
                    capture_output=True,
                    text=True,
                    timeout=10
                )
                
                if result.returncode == 0:
                    # Buscar servicios de PostgreSQL en la salida
                    output = result.stdout.lower()
                    if 'postgresql' in output:
                        # Verificar si algún servicio de PostgreSQL está corriendo
                        # Buscar líneas que contengan "postgresql" y "running"
                        lines = result.stdout.split('\n')
                        for i, line in enumerate(lines):
                            if 'postgresql' in line.lower():
                                # Verificar las siguientes líneas para ver el estado
                                for j in range(i, min(i+5, len(lines))):
                                    if 'running' in lines[j].lower():
                                        print("✓ Servicio de PostgreSQL está corriendo")
                                        return True
                
                # Alternativa: intentar conectar directamente
                # Si podemos conectar, el servicio está corriendo
                try:
                    host = os.getenv('POSTGRES_HOST', 'localhost')
                    port = os.getenv('POSTGRES_PORT', '5432')
                    user = os.getenv('POSTGRES_USER', 'postgres')
                    password = os.getenv('POSTGRES_PASSWORD', 'postgres')
                    test_uri = f'postgresql://{user}:{password}@{host}:{port}/postgres'
                    test_engine = create_engine(test_uri, connect_args={'connect_timeout': 3})
                    with test_engine.connect() as conn:
                        conn.execute(text("SELECT 1"))
                    test_engine.dispose()
                    print("✓ PostgreSQL está accesible")
                    return True
                except Exception:
                    pass
                    
            except Exception as e:
                print(f"⚠ No se pudo verificar el servicio: {e}")
                # Intentar conectar directamente como fallback
                try:
                    host = os.getenv('POSTGRES_HOST', 'localhost')
                    port = os.getenv('POSTGRES_PORT', '5432')
                    user = os.getenv('POSTGRES_USER', 'postgres')
                    password = os.getenv('POSTGRES_PASSWORD', 'postgres')
                    test_uri = f'postgresql://{user}:{password}@{host}:{port}/postgres'
                    test_engine = create_engine(test_uri, connect_args={'connect_timeout': 3})
                    with test_engine.connect() as conn:
                        conn.execute(text("SELECT 1"))
                    test_engine.dispose()
                    print("✓ PostgreSQL está accesible (verificación directa)")
                    return True
                except Exception:
                    pass
        else:
            # En Linux/Mac, verificar proceso
            result = subprocess.run(
                ['pg_isready'],
                capture_output=True,
                text=True,
                timeout=5
            )
            if result.returncode == 0:
                print("✓ Servicio de PostgreSQL está corriendo")
                return True
    
    except Exception as e:
        print(f"⚠ Error al verificar servicio: {e}")
    
    return False

def get_postgresql_connection_string():
    """Obtiene la cadena de conexión a PostgreSQL desde variables de entorno o valores por defecto"""
    host = os.getenv('POSTGRES_HOST', 'localhost')
    port = os.getenv('POSTGRES_PORT', '5432')
    user = os.getenv('POSTGRES_USER', 'postgres')
    password = os.getenv('POSTGRES_PASSWORD', 'postgres')
    database = os.getenv('POSTGRES_DB', 'sga_loteamiento')
    
    return f'postgresql://{user}:{password}@{host}:{port}/{database}'

def create_database_if_not_exists(connection_string, database_name):
    """Crea la base de datos si no existe"""
    # Conectar a la base de datos 'postgres' por defecto
    base_uri = connection_string.rsplit('/', 1)[0] + '/postgres'
    
    try:
        print(f"\nConectando a PostgreSQL para crear la base de datos '{database_name}'...")
        engine = create_engine(base_uri, isolation_level="AUTOCOMMIT", connect_args={'connect_timeout': 10})
        
        with engine.connect() as conn:
            # Verificar si la base de datos existe
            print(f"Verificando si la base de datos '{database_name}' existe...")
            result = conn.execute(
                text("SELECT 1 FROM pg_database WHERE datname = :dbname"),
                {"dbname": database_name}
            )
            exists = result.fetchone() is not None
            
            if not exists:
                print(f"✓ La base de datos '{database_name}' no existe")
                print(f"Creando base de datos '{database_name}'...")
                conn.execute(text(f'CREATE DATABASE "{database_name}"'))
                print(f"✓ Base de datos '{database_name}' creada exitosamente")
            else:
                print(f"✓ Base de datos '{database_name}' ya existe")
        
        engine.dispose()
        return True
    except OperationalError as e:
        error_msg = str(e).lower()
        print(f"\n✗ Error al conectar a PostgreSQL: {e}")
        print("\nPor favor verifica:")
        print("  1. Que PostgreSQL esté instalado")
        print("  2. Que el servicio de PostgreSQL esté corriendo")
        print("  3. Que las credenciales sean correctas")
        
        if 'password' in error_msg or 'authentication' in error_msg:
            print("\n⚠ Error de autenticación:")
            print("  - Verifica que la contraseña del usuario 'postgres' sea correcta")
            print("  - La contraseña se establece durante la instalación de PostgreSQL")
        elif 'could not connect' in error_msg or 'connection refused' in error_msg:
            print("\n⚠ Error de conexión:")
            print("  - Verifica que el servicio de PostgreSQL esté corriendo")
            if platform.system() == 'Windows':
                print("  - Abre 'Servicios' (services.msc) y busca 'PostgreSQL'")
                print("  - Asegúrate de que el servicio esté 'En ejecución'")
        
        return False
    except Exception as e:
        print(f"\n✗ Error al crear la base de datos: {e}")
        import traceback
        traceback.print_exc()
        return False

def create_tables(app):
    """Crea todas las tablas según los modelos"""
    try:
        print("\nCreando tablas...")
        with app.app_context():
            db.create_all()
            print("✓ Todas las tablas creadas exitosamente")
            return True
    except Exception as e:
        print(f"✗ Error al crear las tablas: {e}")
        return False

def create_admin_user(app):
    """Crea el usuario admin por defecto si no existe"""
    try:
        with app.app_context():
            # Verificar si ya existe un usuario admin
            admin = Usuario.query.filter_by(usuario='admin').first()
            
            if admin:
                print("✓ Usuario 'admin' ya existe")
                return True
            
            print("\nCreando usuario administrador...")
            admin = Usuario(
                usuario='admin',
                nombre='Administrador',
                iniciales='ADM',
                nivel_acceso=1,
                activo=True
            )
            admin.set_password('admin123')
            
            db.session.add(admin)
            db.session.commit()
            
            print("✓ Usuario 'admin' creado exitosamente")
            print("  Usuario: admin")
            print("  Contraseña: admin123")
            print("  ⚠ IMPORTANTE: Cambia la contraseña después del primer inicio de sesión")
            return True
    except Exception as e:
        print(f"✗ Error al crear usuario admin: {e}")
        return False

def install_postgresql_windows():
    """Guía al usuario para instalar PostgreSQL en Windows"""
    print("\n" + "="*60)
    print("PostgreSQL no está instalado")
    print("="*60)
    print("\nPara instalar PostgreSQL en Windows:")
    print("1. Descarga el instalador desde: https://www.postgresql.org/download/windows/")
    print("2. Ejecuta el instalador y sigue las instrucciones")
    print("3. Durante la instalación, anota:")
    print("   - Contraseña del usuario 'postgres'")
    print("   - Puerto (por defecto: 5432)")
    print("4. Después de instalar, ejecuta este script nuevamente")
    print("\nO configura las variables de entorno:")
    print("  POSTGRES_HOST=localhost")
    print("  POSTGRES_PORT=5432")
    print("  POSTGRES_USER=postgres")
    print("  POSTGRES_PASSWORD=tu_contraseña")
    print("  POSTGRES_DB=sga_loteamiento")
    print("="*60)
    return False

def main():
    """Función principal de instalación"""
    print("="*60)
    print("INSTALACIÓN DE BASE DE DATOS - SGA LOTEAMIENTO")
    print("="*60)
    
    # Verificar si se quiere usar PostgreSQL o SQLite
    use_postgres = os.getenv('USE_POSTGRES', 'false').lower() == 'true'
    
    if not use_postgres:
        print("\nUsando SQLite (base de datos local)")
        print("Para usar PostgreSQL, establece la variable de entorno:")
        print("  USE_POSTGRES=true")
        
        # Crear aplicación con SQLite
        app = create_app()
        
        # Crear tablas
        if not create_tables(app):
            return False
        
        # Crear usuario admin
        if not create_admin_user(app):
            return False
        
        print("\n" + "="*60)
        print("✓ Instalación completada exitosamente (SQLite)")
        print("="*60)
        return True
    
    # Verificar PostgreSQL
    print("\nVerificando PostgreSQL...")
    if not check_postgresql_installed():
        if platform.system() == 'Windows':
            install_postgresql_windows()
        else:
            print("\nPostgreSQL no está instalado.")
            print("Por favor instala PostgreSQL antes de continuar.")
            print("En Linux: sudo apt-get install postgresql postgresql-contrib")
            print("En macOS: brew install postgresql")
        return False
    
    # Verificar si está corriendo (pero continuar de todas formas, intentará conectar)
    if not check_postgresql_running():
        print("\n⚠ PostgreSQL está instalado pero el servicio podría no estar corriendo.")
        print("Intentando conectar de todas formas...")
        if platform.system() == 'Windows':
            print("Si falla, inicia el servicio desde: Servicios de Windows (services.msc)")
        else:
            print("Si falla, inicia el servicio con: sudo systemctl start postgresql")
        # No retornar False aquí, dejar que intente conectar
    
    # Obtener configuración de conexión
    connection_string = get_postgresql_connection_string()
    database_name = os.getenv('POSTGRES_DB', 'sga_loteamiento')
    
    print(f"\nConfiguración de conexión:")
    print(f"  Host: {os.getenv('POSTGRES_HOST', 'localhost')}")
    print(f"  Puerto: {os.getenv('POSTGRES_PORT', '5432')}")
    print(f"  Usuario: {os.getenv('POSTGRES_USER', 'postgres')}")
    print(f"  Base de datos: {database_name}")
    
    # Crear base de datos si no existe
    if not create_database_if_not_exists(connection_string, database_name):
        return False
    
    # Configurar la aplicación para usar PostgreSQL
    os.environ['DATABASE_URL'] = connection_string
    
    # Crear aplicación
    app = create_app()
    
    # Crear tablas
    if not create_tables(app):
        return False
    
    # Crear usuario admin
    if not create_admin_user(app):
        return False
    
    print("\n" + "="*60)
    print("✓ Instalación completada exitosamente (PostgreSQL)")
    print("="*60)
    print("\nCredenciales de acceso:")
    print("  Usuario: admin")
    print("  Contraseña: admin123")
    print("  ⚠ IMPORTANTE: Cambia la contraseña después del primer inicio de sesión")
    print("="*60)
    
    return True

if __name__ == '__main__':
    success = main()
    sys.exit(0 if success else 1)

