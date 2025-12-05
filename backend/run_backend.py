#!/usr/bin/env python3
"""
Script para ejecutar el backend Flask
Diseñado para ser ejecutado desde Tauri
"""
import os
import sys

# Asegurar que el directorio del backend esté en el path
backend_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, backend_dir)

# Cambiar al directorio del backend
os.chdir(backend_dir)

# Verificar si se necesita ejecutar la instalación
def check_database_setup():
    """Verifica si la base de datos está configurada correctamente"""
    try:
        from app import create_app
        from models import db, Usuario
        
        app = create_app()
        with app.app_context():
            # Intentar conectar a la base de datos
            db.engine.connect()
            
            # Verificar si existe al menos un usuario (indica que está inicializada)
            try:
                user_count = Usuario.query.count()
                if user_count == 0:
                    # Base de datos existe pero no tiene usuarios, ejecutar instalación
                    print("⚠ Base de datos vacía, ejecutando instalación...")
                    return False
                return True
            except Exception:
                # Error al consultar, probablemente las tablas no existen
                return False
    except Exception as e:
        # Error de conexión, probablemente la base de datos no existe
        print(f"⚠ Error al conectar a la base de datos: {e}")
        return False

def run_installation():
    """Ejecuta el script de instalación de la base de datos"""
    try:
        import subprocess
        result = subprocess.run(
            [sys.executable, os.path.join(backend_dir, 'install_db.py')],
            cwd=backend_dir,
            capture_output=False,
            text=True
        )
        return result.returncode == 0
    except Exception as e:
        print(f"✗ Error al ejecutar instalación: {e}")
        return False

if __name__ == '__main__':
    # Verificar si la base de datos está configurada
    if not check_database_setup():
        print("\n" + "="*60)
        print("CONFIGURACIÓN INICIAL DE BASE DE DATOS")
        print("="*60)
        
        # Si se está usando PostgreSQL, ejecutar instalación
        if os.getenv('USE_POSTGRES', 'false').lower() == 'true':
            if not run_installation():
                print("\n✗ Error en la instalación. Verifica la configuración.")
                print("  Revisa el archivo .env y las variables de entorno.")
                sys.exit(1)
        else:
            # Para SQLite, solo crear las tablas y usuario admin
            print("Configurando base de datos SQLite...")
            from app import create_app
            from models import db, Usuario
            
            app = create_app()
            with app.app_context():
                try:
                    db.create_all()
                    
                    # Crear usuario admin si no existe
                    if Usuario.query.count() == 0:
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
                        print("✓ Usuario 'admin' creado (contraseña: admin123)")
                    
                    print("✓ Base de datos SQLite configurada correctamente")
                except Exception as e:
                    print(f"✗ Error al configurar SQLite: {e}")
                    sys.exit(1)
        
        print("="*60 + "\n")
    
    # Importar y ejecutar la aplicación
    from app import create_app, app
    
    # Crear la aplicación
    flask_app = create_app()
    
    # Configurar para producción (sin debug)
    flask_app.config['DEBUG'] = False
    flask_app.config['TESTING'] = False
    
    # Ejecutar en modo producción
    print("Iniciando SERINMSA Backend...")
    print(f"Directorio: {backend_dir}")
    print(f"Base de datos: {flask_app.config.get('SQLALCHEMY_DATABASE_URI', 'N/A')}")
    print("Servidor: http://localhost:5000")
    
    # Ejecutar sin debug para mejor rendimiento
    flask_app.run(host='127.0.0.1', port=5000, debug=False, use_reloader=False)

