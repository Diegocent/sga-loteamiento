#!/usr/bin/env python3
"""
Script para ejecutar el backend Flask
Diseñado para ser ejecutado desde Tauri
"""
import os
import sys
import logging
from datetime import datetime

# Función auxiliar para limpiar rutas de Windows
def clean_path(path):
    """Limpia el prefijo \\?\ de las rutas de Windows si existe"""
    if path and path.startswith('\\\\?\\'):
        return path[4:]
    return path

# Asegurar que el directorio del backend esté en el path
backend_dir = os.path.dirname(os.path.abspath(__file__))
# Limpiar el prefijo \\?\ si existe
backend_dir = clean_path(backend_dir)
sys.path.insert(0, backend_dir)

# Cambiar al directorio del backend
os.chdir(backend_dir)

# Configurar logging a archivo
def setup_logging():
    """Configura el logging para escribir en un archivo"""
    # Determinar dónde guardar los logs
    if os.getenv('TAURI_APP_RESOURCE_DIR'):
        # En Tauri, guardar en la carpeta de recursos
        log_dir = os.getenv('TAURI_APP_RESOURCE_DIR')
    else:
        # En desarrollo, guardar en el directorio del backend
        log_dir = backend_dir
    
    # Crear directorio de logs si no existe
    logs_dir = os.path.join(log_dir, 'logs')
    os.makedirs(logs_dir, exist_ok=True)
    
    # Nombre del archivo de log con fecha
    log_filename = os.path.join(logs_dir, f'backend_{datetime.now().strftime("%Y%m%d")}.log')
    
    # Configurar logging con encoding UTF-8 y manejo de errores
    import sys
    if sys.platform == 'win32':
        # En Windows, usar encoding UTF-8 y reemplazar caracteres problemáticos
        class SafeFileHandler(logging.FileHandler):
            def emit(self, record):
                try:
                    super().emit(record)
                except UnicodeEncodeError:
                    # Reemplazar caracteres problemáticos
                    record.msg = str(record.msg).encode('ascii', 'replace').decode('ascii')
                    super().emit(record)
        
        file_handler = SafeFileHandler(log_filename, encoding='utf-8')
    else:
        file_handler = logging.FileHandler(log_filename, encoding='utf-8')
    
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - [%(levelname)s] - %(message)s',
        handlers=[
            file_handler,
            logging.StreamHandler(sys.stdout)  # También mostrar en consola si está disponible
        ]
    )
    
    logger = logging.getLogger(__name__)
    logger.info("="*60)
    logger.info("SERINMSA Backend - Iniciando")
    logger.info(f"Logs guardados en: {log_filename}")
    logger.info("="*60)
    
    return logger, log_filename

# Configurar logging
logger, log_file = setup_logging()

# Verificar e instalar dependencias si es necesario
def check_and_install_dependencies():
    """Verifica e instala las dependencias de Python si no están disponibles"""
    # Lista de dependencias críticas que deben estar instaladas
    critical_dependencies = {
        'flask': 'Flask',
        'flask_cors': 'Flask-CORS',
        'flask_jwt_extended': 'Flask-JWT-Extended',
        'flask_bcrypt': 'Flask-Bcrypt',
        'sqlalchemy': 'SQLAlchemy',
        'dotenv': 'python-dotenv'
    }
    
    missing_dependencies = []
    
    # Verificar cada dependencia crítica
    for module_name, package_name in critical_dependencies.items():
        try:
            __import__(module_name)
            logger.info(f"OK: {package_name} encontrado")
        except ImportError:
            missing_dependencies.append(package_name)
            logger.warning(f"WARNING: {package_name} no encontrado")
    
    # Si todas las dependencias están instaladas, retornar True
    if not missing_dependencies:
        logger.info("OK: Todas las dependencias de Python encontradas")
        return True
    
    # Si faltan dependencias, intentar instalarlas
    logger.warning(f"WARNING: Faltan dependencias: {', '.join(missing_dependencies)}")
    logger.warning("Intentando instalar dependencias...")
    print(f"WARNING: Faltan dependencias: {', '.join(missing_dependencies)}")
    print("Intentando instalar dependencias...")
    
    try:
        # Buscar requirements.txt
        requirements_file = os.path.join(backend_dir, 'requirements.txt')
        # Limpiar la ruta del prefijo \\?\ si existe
        requirements_file = clean_path(requirements_file)
        
        if not os.path.exists(requirements_file):
            logger.error(f"ERROR: No se encontro requirements.txt en: {requirements_file}")
            print(f"ERROR: No se encontro requirements.txt en: {requirements_file}")
            return False
        
        # Intentar instalar dependencias
        try:
            import subprocess
            import site
            logger.info(f"Instalando dependencias desde: {requirements_file}")
            print(f"Instalando dependencias desde: {requirements_file}")
            logger.info(f"Python ejecutable: {sys.executable}")
            logger.info(f"Python version: {sys.version}")
            logger.info(f"Python path: {sys.path}")
            
            # Limpiar el backend_dir también
            clean_backend_dir = clean_path(backend_dir)
            
            # Verificar si hay wheels locales para instalación offline
            wheels_dir = os.path.join(backend_dir, 'wheels')
            wheels_dir = clean_path(wheels_dir)
            has_wheels = os.path.exists(wheels_dir) and os.path.isdir(wheels_dir)
            
            if has_wheels:
                wheels_files = [f for f in os.listdir(wheels_dir) if f.endswith('.whl')]
                if wheels_files:
                    logger.info(f"Wheels locales encontrados: {len(wheels_files)} archivos")
                    print(f"Instalando desde wheels locales ({len(wheels_files)} archivos)...")
                    # Instalar desde wheels locales (offline)
                    install_commands = [
                        [sys.executable, '-m', 'pip', 'install', '--no-index', '--find-links', wheels_dir, '-r', requirements_file],
                        [sys.executable, '-m', 'pip', 'install', '--no-index', '--find-links', wheels_dir, '-r', requirements_file, '--user']
                    ]
                else:
                    has_wheels = False
                    logger.warning("Carpeta wheels existe pero está vacía")
            
            if not has_wheels:
                # Intentar instalar desde internet (requiere conexión)
                logger.info("No se encontraron wheels locales, intentando instalar desde internet...")
                print("Instalando desde internet (requiere conexión)...")
                install_commands = [
                    [sys.executable, '-m', 'pip', 'install', '-r', requirements_file],
                    [sys.executable, '-m', 'pip', 'install', '-r', requirements_file, '--user']
                ]
            
            result = None
            for install_cmd in install_commands:
                logger.info(f"Intentando instalar con: {' '.join(install_cmd)}")
                result = subprocess.run(
                    install_cmd,
                    cwd=clean_backend_dir,
                    capture_output=True,
                    text=True,
                    timeout=300  # 5 minutos máximo
                )
                if result.returncode == 0:
                    logger.info(f"Instalacion exitosa con: {' '.join(install_cmd)}")
                    break
                else:
                    logger.warning(f"Instalacion fallo con: {' '.join(install_cmd)}")
                    logger.warning(f"Error: {result.stderr}")
            
            if result is None:
                logger.error("ERROR: No se pudo ejecutar pip install")
                return False
            
            logger.info(f"Pip stdout: {result.stdout}")
            if result.stderr:
                logger.warning(f"Pip stderr: {result.stderr}")
            
            if result.returncode == 0:
                logger.info("OK: Comando pip ejecutado correctamente")
                print("OK: Comando pip ejecutado correctamente")
                
                # Recargar site-packages para que Python encuentre los módulos instalados
                import importlib
                import time
                
                # Forzar recarga de site
                try:
                    importlib.reload(site)
                except:
                    pass
                
                # Agregar user site-packages y site-packages del sistema
                try:
                    # Obtener user site-packages
                    try:
                        user_site = site.getusersitepackages()
                        if user_site:
                            user_site = clean_path(user_site)
                            if user_site and user_site not in sys.path:
                                sys.path.insert(0, user_site)
                                logger.info(f"Agregado user site-packages: {user_site}")
                    except:
                        pass
                    
                    # También agregar site-packages del sistema
                    try:
                        for site_dir in site.getsitepackages():
                            site_dir = clean_path(site_dir)
                            if site_dir and site_dir not in sys.path:
                                sys.path.insert(0, site_dir)
                                logger.info(f"Agregado site-packages: {site_dir}")
                    except:
                        pass
                    
                    # Agregar también el directorio base de site-packages del usuario
                    try:
                        import site
                        user_base = getattr(site, 'USER_BASE', None)
                        if user_base:
                            user_base = clean_path(user_base)
                            user_site_packages = os.path.join(user_base, 'Lib', 'site-packages')
                            if os.path.exists(user_site_packages) and user_site_packages not in sys.path:
                                sys.path.insert(0, user_site_packages)
                                logger.info(f"Agregado user base site-packages: {user_site_packages}")
                    except:
                        pass
                except Exception as e:
                    logger.warning(f"No se pudieron agregar site-packages: {e}")
                
                # Esperar un momento para que los módulos estén disponibles
                time.sleep(5)
                
                # Limpiar el cache de importaciones de Flask y módulos relacionados
                modules_to_remove = [m for m in sys.modules.keys() if any(m.startswith(prefix) for prefix in ['flask', 'werkzeug', 'sqlalchemy', 'dotenv'])]
                for mod in modules_to_remove:
                    del sys.modules[mod]
                    logger.info(f"Eliminado del cache: {mod}")
                
                # Verificar nuevamente todas las dependencias críticas
                still_missing = []
                for module_name, package_name in critical_dependencies.items():
                    try:
                        __import__(module_name)
                        logger.info(f"OK: {package_name} importado correctamente")
                    except ImportError as e:
                        still_missing.append(package_name)
                        logger.error(f"ERROR: {package_name} aún no disponible después de la instalación: {e}")
                
                if not still_missing:
                    logger.info("OK: Todas las dependencias importadas correctamente después de la instalación")
                    print("OK: Todas las dependencias importadas correctamente después de la instalación")
                    return True
                else:
                    logger.error(f"ERROR: Aún faltan dependencias: {', '.join(still_missing)}")
                    logger.error(f"Python path actualizado: {sys.path}")
                    print(f"ERROR: Aún faltan dependencias: {', '.join(still_missing)}")
                    
                    # Intentar verificar dónde se instalaron los paquetes y agregarlos al path
                    # Mapeo de nombres de módulos a nombres de paquetes pip
                    module_to_pip_name = {
                        'flask': 'Flask',
                        'flask_cors': 'Flask-CORS',
                        'flask_jwt_extended': 'Flask-JWT-Extended',
                        'flask_bcrypt': 'Flask-Bcrypt',
                        'sqlalchemy': 'SQLAlchemy',
                        'dotenv': 'python-dotenv'
                    }
                    
                    try:
                        for package_name in still_missing:
                            # Obtener el nombre del módulo correspondiente
                            module_name = None
                            pip_package_name = None
                            for mod, pkg in critical_dependencies.items():
                                if pkg == package_name:
                                    module_name = mod
                                    pip_package_name = module_to_pip_name.get(mod, package_name)
                                    break
                            
                            if module_name and pip_package_name:
                                pip_result = subprocess.run(
                                    [sys.executable, '-m', 'pip', 'show', pip_package_name],
                                    capture_output=True,
                                    text=True,
                                    timeout=30
                                )
                                if pip_result.returncode == 0:
                                    logger.info(f"{package_name} instalado en: {pip_result.stdout}")
                                    # Intentar extraer la ubicación del output
                                    for line in pip_result.stdout.split('\n'):
                                        if line.startswith('Location:'):
                                            package_location = line.split(':', 1)[1].strip()
                                            package_location = clean_path(package_location)
                                            if package_location and package_location not in sys.path:
                                                sys.path.insert(0, package_location)
                                                logger.info(f"Agregado {package_name} location al path: {package_location}")
                    except Exception as e:
                        logger.error(f"Error al verificar paquetes: {e}")
                    
                    # Esperar un poco más y verificar nuevamente
                    time.sleep(2)
                    final_missing = []
                    for module_name, package_name in critical_dependencies.items():
                        try:
                            __import__(module_name)
                        except ImportError:
                            final_missing.append(package_name)
                    
                    if not final_missing:
                        logger.info("OK: Todas las dependencias importadas después de actualizar el path")
                        print("OK: Todas las dependencias importadas después de actualizar el path")
                        return True
                    else:
                        logger.error(f"ERROR: Todavía faltan dependencias: {', '.join(final_missing)}")
                        return False
            else:
                logger.error(f"ERROR: Error al instalar dependencias (codigo {result.returncode})")
                logger.error(f"Stdout: {result.stdout}")
                logger.error(f"Stderr: {result.stderr}")
                print(f"ERROR: Error al instalar dependencias: {result.stderr}")
                return False
        except subprocess.TimeoutExpired:
            logger.error("ERROR: Timeout al instalar dependencias")
            print("ERROR: Timeout al instalar dependencias")
            return False
        except Exception as e:
            logger.error(f"ERROR: Excepcion al instalar dependencias: {e}", exc_info=True)
            print(f"ERROR: Excepcion al instalar dependencias: {e}")
            return False
    except Exception as e:
        logger.error(f"ERROR: Excepcion general al instalar dependencias: {e}", exc_info=True)
        print(f"ERROR: Excepcion general al instalar dependencias: {e}")
        return False

# Verificar e instalar dependencias antes de continuar
if not check_and_install_dependencies():
    logger.error("ERROR: No se pudieron instalar las dependencias necesarias")
    logger.error("Por favor instala manualmente: pip install -r requirements.txt")
    print("ERROR: No se pudieron instalar las dependencias necesarias")
    print("Por favor instala manualmente: pip install -r requirements.txt")
    sys.exit(1)

# Verificar si se necesita ejecutar la instalación
def check_database_setup():
    """Verifica si la base de datos está configurada correctamente"""
    try:
        import os
        from app import create_app
        from models import db, Usuario
        
        logger.info("[INIT] Verificando configuración de base de datos...")
        logger.info(f"[INIT] DATABASE_URL: {os.getenv('DATABASE_URL', 'No configurado')}")
        logger.info(f"[INIT] TAURI_APP_RESOURCE_DIR: {os.getenv('TAURI_APP_RESOURCE_DIR', 'No configurado')}")
        print(f"[INIT] Verificando configuración de base de datos...")
        print(f"[INIT] DATABASE_URL: {os.getenv('DATABASE_URL', 'No configurado')}")
        print(f"[INIT] TAURI_APP_RESOURCE_DIR: {os.getenv('TAURI_APP_RESOURCE_DIR', 'No configurado')}")
        
        app = create_app()
        db_uri = app.config.get('SQLALCHEMY_DATABASE_URI', 'N/A')
        logger.info(f"[INIT] URI de base de datos configurada: {db_uri}")
        print(f"[INIT] URI de base de datos configurada: {db_uri}")
        
        with app.app_context():
            # Intentar conectar a la base de datos
            try:
                conn = db.engine.connect()
                logger.info("[INIT] OK: Conexion a la base de datos exitosa")
                print("[INIT] OK: Conexion a la base de datos exitosa")
                conn.close()
            except Exception as conn_err:
                logger.error(f"[INIT] ERROR: Error al conectar: {conn_err}")
                print(f"[INIT] ERROR: Error al conectar: {conn_err}")
                return False
            
            # Verificar si las tablas existen
            try:
                inspector = db.inspect(db.engine)
                tables = inspector.get_table_names()
                logger.info(f"[INIT] Tablas encontradas: {len(tables)}")
                print(f"[INIT] Tablas encontradas: {len(tables)}")
                if 'usuarios' not in tables:
                    logger.warning("[INIT] WARNING: Tabla 'usuarios' no existe")
                    print("[INIT] WARNING: Tabla 'usuarios' no existe")
                    return False
                logger.info("[INIT] OK: Tabla 'usuarios' existe")
                print("[INIT] OK: Tabla 'usuarios' existe")
            except Exception as inspect_err:
                logger.error(f"[INIT] ERROR: Error al verificar tablas: {inspect_err}")
                print(f"[INIT] ERROR: Error al verificar tablas: {inspect_err}")
                return False
            
            # Verificar si existe al menos un usuario (indica que está inicializada)
            try:
                user_count = Usuario.query.count()
                logger.info(f"[INIT] Usuarios encontrados: {user_count}")
                print(f"[INIT] Usuarios encontrados: {user_count}")
                if user_count == 0:
                    # Base de datos existe pero no tiene usuarios, ejecutar instalación
                    logger.warning("[INIT] WARNING: Base de datos vacia, necesita inicializacion")
                    print("[INIT] WARNING: Base de datos vacia, necesita inicializacion")
                    return False
                
                # Verificar específicamente el usuario admin
                admin = Usuario.query.filter_by(usuario='admin').first()
                if admin:
                    logger.info(f"[INIT] OK: Usuario 'admin' encontrado (ID: {admin.id}, Activo: {admin.activo})")
                    print(f"[INIT] OK: Usuario 'admin' encontrado (ID: {admin.id}, Activo: {admin.activo})")
                else:
                    logger.warning("[INIT] WARNING: Usuario 'admin' no encontrado")
                    print("[INIT] WARNING: Usuario 'admin' no encontrado")
                    return False
                    
                return True
            except Exception as query_err:
                # Error al consultar, probablemente las tablas no existen
                logger.error(f"[INIT] ERROR: Error al consultar usuarios: {query_err}")
                print(f"[INIT] ERROR: Error al consultar usuarios: {query_err}")
                import traceback
                traceback.print_exc()
                logger.exception("Traceback completo:")
                return False
    except Exception as e:
        # Error de conexión, probablemente la base de datos no existe
        logger.error(f"[INIT] ERROR: Error general al verificar base de datos: {e}")
        print(f"[INIT] ERROR: Error general al verificar base de datos: {e}")
        import traceback
        traceback.print_exc()
        logger.exception("Traceback completo:")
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
        print(f"ERROR: Error al ejecutar instalacion: {e}")
        return False

if __name__ == '__main__':
    # Verificar si la base de datos está configurada
    logger.info("Iniciando verificación de base de datos...")
    if not check_database_setup():
        logger.info("="*60)
        logger.info("CONFIGURACIÓN INICIAL DE BASE DE DATOS")
        logger.info("="*60)
        print("\n" + "="*60)
        print("CONFIGURACIÓN INICIAL DE BASE DE DATOS")
        print("="*60)
        
        # Si se está usando PostgreSQL, ejecutar instalación
        if os.getenv('USE_POSTGRES', 'false').lower() == 'true':
            if not run_installation():
                print("\nERROR: Error en la instalacion. Verifica la configuracion.")
                print("  Revisa el archivo .env y las variables de entorno.")
                sys.exit(1)
        else:
            # Para SQLite, solo crear las tablas y usuario admin
            logger.info("\n[INIT] Configurando base de datos SQLite...")
            print("\n[INIT] Configurando base de datos SQLite...")
            import os
            db_uri = os.getenv('DATABASE_URL', 'No configurado')
            logger.info(f"[INIT] DATABASE_URL: {db_uri}")
            print(f"[INIT] DATABASE_URL: {db_uri}")
            
            from app import create_app
            from models import db, Usuario
            
            app = create_app()
            actual_db_uri = app.config.get('SQLALCHEMY_DATABASE_URI', 'N/A')
            logger.info(f"[INIT] URI de base de datos: {actual_db_uri}")
            print(f"[INIT] URI de base de datos: {actual_db_uri}")
            
            with app.app_context():
                try:
                    logger.info("[INIT] Creando tablas...")
                    print("[INIT] Creando tablas...")
                    db.create_all()
                    logger.info("[INIT] OK: Tablas creadas")
                    print("[INIT] OK: Tablas creadas")
                    
                    # Verificar que las tablas se crearon
                    inspector = db.inspect(db.engine)
                    tables = inspector.get_table_names()
                    logger.info(f"[INIT] Tablas creadas: {', '.join(tables)}")
                    print(f"[INIT] Tablas creadas: {', '.join(tables)}")
                    
                    # Crear usuario admin si no existe
                    admin_existente = Usuario.query.filter_by(usuario='admin').first()
                    if not admin_existente:
                        logger.info("[INIT] Creando usuario administrador...")
                        print("[INIT] Creando usuario administrador...")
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
                        logger.info("[INIT] Usuario 'admin' agregado a la sesión y commit realizado")
                        print("[INIT] Usuario 'admin' agregado a la sesión y commit realizado")
                        
                        # Verificar que se creó correctamente
                        admin_verificado = Usuario.query.filter_by(usuario='admin').first()
                        if admin_verificado:
                            logger.info(f"[INIT] Usuario 'admin' verificado (ID: {admin_verificado.id})")
                            print(f"[INIT] Usuario 'admin' verificado (ID: {admin_verificado.id})")
                            if admin_verificado.verify_password('admin123'):
                                logger.info("[INIT] OK: Usuario 'admin' creado correctamente (contrasena: admin123)")
                                print("[INIT] OK: Usuario 'admin' creado correctamente (contrasena: admin123)")
                            else:
                                logger.warning("[INIT] WARNING: Usuario 'admin' creado pero la verificacion de contrasena fallo")
                                print("[INIT] WARNING: Usuario 'admin' creado pero la verificacion de contrasena fallo")
                                logger.info("[INIT] Intentando recrear contraseña...")
                                print("[INIT] Intentando recrear contraseña...")
                                admin_verificado.set_password('admin123')
                                db.session.commit()
                                if admin_verificado.verify_password('admin123'):
                                    logger.info("[INIT] OK: Contrasena corregida exitosamente")
                                    print("[INIT] OK: Contrasena corregida exitosamente")
                                else:
                                    logger.error("[INIT] ERROR: No se pudo corregir la contrasena")
                                    print("[INIT] ERROR: No se pudo corregir la contrasena")
                        else:
                            logger.error("[INIT] ERROR: No se pudo encontrar el usuario despues de crearlo")
                            print("[INIT] ERROR: No se pudo encontrar el usuario despues de crearlo")
                    else:
                        logger.info(f"OK: Usuario 'admin' ya existe (ID: {admin_existente.id})")
                        print(f"OK: Usuario 'admin' ya existe (ID: {admin_existente.id})")
                        # Verificar que la contraseña funciona
                        if not admin_existente.verify_password('admin123'):
                            logger.warning("WARNING: La contrasena del usuario admin no es 'admin123'")
                            print("WARNING: La contrasena del usuario admin no es 'admin123'")
                            logger.info("  Actualizando contrasena...")
                            print("  Actualizando contrasena...")
                            admin_existente.set_password('admin123')
                            db.session.commit()
                            if admin_existente.verify_password('admin123'):
                                logger.info("OK: Contrasena actualizada correctamente")
                                print("OK: Contrasena actualizada correctamente")
                            else:
                                logger.error("ERROR: No se pudo actualizar la contrasena")
                                print("ERROR: No se pudo actualizar la contrasena")
                    
                    logger.info("OK: Base de datos SQLite configurada correctamente")
                    print("OK: Base de datos SQLite configurada correctamente")
                except Exception as e:
                    logger.error(f"ERROR: Error al configurar SQLite: {e}")
                    print(f"ERROR: Error al configurar SQLite: {e}")
                    import traceback
                    logger.exception("Traceback completo:")
                    traceback.print_exc()
                    sys.exit(1)
        
        print("="*60 + "\n")
    
    # Importar y ejecutar la aplicación
    from app import create_app, app

    # Diagnóstico: qué archivo de rutas catalogos está usando este proceso (evita backend duplicado/antiguo).
    try:
        import importlib.util
        _spec = importlib.util.find_spec('routes.catalogos')
        if _spec and getattr(_spec, 'origin', None):
            logger.info(f"[SGA] routes.catalogos cargado desde: {_spec.origin}")
            print(f"[SGA] routes.catalogos cargado desde: {_spec.origin}")
    except Exception:
        pass
    
    # Crear la aplicación
    flask_app = create_app()
    
    # Configurar para producción (sin debug)
    flask_app.config['DEBUG'] = False
    flask_app.config['TESTING'] = False
    
    # Ejecutar en modo producción
    logger.info("="*60)
    logger.info("Iniciando SERINMSA Backend...")
    logger.info(f"Directorio: {backend_dir}")
    logger.info(f"Base de datos: {flask_app.config.get('SQLALCHEMY_DATABASE_URI', 'N/A')}")
    logger.info(f"Logs guardados en: {log_file}")
    logger.info("Servidor: http://localhost:5000")
    logger.info("="*60)
    print("Iniciando SERINMSA Backend...")
    print(f"Directorio: {backend_dir}")
    print(f"Base de datos: {flask_app.config.get('SQLALCHEMY_DATABASE_URI', 'N/A')}")
    print(f"Logs guardados en: {log_file}")
    print("Servidor: http://localhost:5000")
    
    # Configurar manejo de excepciones global para prevenir cierres inesperados
    import sys
    import traceback
    
    def handle_exception(exc_type, exc_value, exc_traceback):
        """Maneja excepciones no capturadas a nivel del sistema"""
        if issubclass(exc_type, KeyboardInterrupt):
            # Permitir que KeyboardInterrupt cierre el programa normalmente
            sys.__excepthook__(exc_type, exc_value, exc_traceback)
            return
        
        logger.error("="*60)
        logger.error("EXCEPCIÓN NO CAPTURADA - El servidor continuará ejecutándose")
        logger.error("="*60)
        logger.error(f"Tipo: {exc_type.__name__}")
        logger.error(f"Error: {exc_value}")
        logger.error("Traceback completo:")
        logger.error("".join(traceback.format_exception(exc_type, exc_value, exc_traceback)))
        logger.error("="*60)
        print("="*60)
        print("EXCEPCIÓN NO CAPTURADA - El servidor continuará ejecutándose")
        print("="*60)
        print(f"Tipo: {exc_type.__name__}")
        print(f"Error: {exc_value}")
        print("Traceback completo:")
        traceback.print_exception(exc_type, exc_value, exc_traceback)
        print("="*60)
    
    # Configurar el manejador de excepciones global
    sys.excepthook = handle_exception
    
    # Ejecutar sin debug para mejor rendimiento, con manejo de errores robusto
    try:
        flask_app.run(host='127.0.0.1', port=5000, debug=False, use_reloader=False)
    except KeyboardInterrupt:
        logger.info("Servidor detenido por el usuario (Ctrl+C)")
        print("\nServidor detenido por el usuario (Ctrl+C)")
        sys.exit(0)
    except Exception as e:
        logger.error(f"Error crítico al ejecutar el servidor: {e}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        print(f"\nError crítico al ejecutar el servidor: {e}")
        traceback.print_exc()
        # No hacer sys.exit() aquí - permitir que el proceso continúe si es posible
        # o que Tauri lo reinicie automáticamente

