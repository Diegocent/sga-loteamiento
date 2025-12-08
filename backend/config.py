import os
from datetime import timedelta

# Base directory of the backend package (this file lives in backend/)
basedir = os.path.abspath(os.path.dirname(__file__))


class Config:
    """Configuración base de la aplicación

    - Default database file is backend/db.sqlite (absolute path).
    - Exposes SQLALCHEMY_ENGINE_OPTIONS so callers (Flask-SQLAlchemy) can
      pass connect args such as a timeout.
    """
    # Prefer an explicit DATABASE_URL env var
    # Si USE_POSTGRES=true, usar PostgreSQL; de lo contrario, usar SQLite
    if os.getenv('USE_POSTGRES', 'false').lower() == 'true':
        # Usar PostgreSQL
        host = os.getenv('POSTGRES_HOST', 'localhost')
        port = os.getenv('POSTGRES_PORT', '5432')
        user = os.getenv('POSTGRES_USER', 'postgres')
        password = os.getenv('POSTGRES_PASSWORD', 'postgres')
        database = os.getenv('POSTGRES_DB', 'sga_loteamiento')
        SQLALCHEMY_DATABASE_URI = os.getenv(
            'DATABASE_URL',
            f'postgresql://{user}:{password}@{host}:{port}/{database}'
        )
    else:
        # Usar SQLite
        # En Tauri, la base de datos debe estar en la carpeta de recursos de la aplicación
        if os.getenv('TAURI_APP_RESOURCE_DIR'):
            # Modo Tauri: usar la carpeta de recursos
            resource_dir = os.getenv('TAURI_APP_RESOURCE_DIR')
            # Limpiar la ruta del prefijo \\?\ de Windows si existe
            if resource_dir.startswith('\\\\?\\'):
                resource_dir = resource_dir[4:]
            # Asegurar que el directorio existe
            os.makedirs(resource_dir, exist_ok=True)
            default_sqlite_path = os.path.join(resource_dir, 'db.sqlite')
        else:
            # Modo desarrollo normal
            default_sqlite_path = os.path.join(basedir, 'db.sqlite')
        
        # Obtener la URI de la base de datos
        db_uri = os.getenv('DATABASE_URL', f'sqlite:///{default_sqlite_path}')
        
        # Limpiar la ruta de la base de datos del prefijo \\?\ si existe (problema en Windows)
        if db_uri.startswith('sqlite:///'):
            # Extraer la ruta del archivo
            db_path = db_uri.replace('sqlite:///', '')
            
            # Remover el prefijo \\?\ si existe
            if db_path.startswith('\\\\?\\'):
                db_path = db_path[4:]
            
            # Asegurar que el directorio existe
            db_dir = os.path.dirname(db_path)
            if db_dir:
                try:
                    os.makedirs(db_dir, exist_ok=True)
                except Exception as e:
                    print(f"Warning: No se pudo crear el directorio de la base de datos: {e}")
            
            # Reconstruir la URI con la ruta limpia
            # Usar barras normales en lugar de barras invertidas para SQLite
            db_path_normalized = db_path.replace('\\', '/')
            SQLALCHEMY_DATABASE_URI = f'sqlite:///{db_path_normalized}'
        else:
            SQLALCHEMY_DATABASE_URI = db_uri

    # Engine options: set a reasonable timeout (seconds) and allow check_same_thread
    # to be controlled by SQLAlchemy/SQLite driver. Individual PRAGMAs are applied
    # per-connection in the application using SQLAlchemy events.
    # Engine options: diferentes para SQLite y PostgreSQL
    if os.getenv('USE_POSTGRES', 'false').lower() == 'true':
        # Opciones para PostgreSQL
        SQLALCHEMY_ENGINE_OPTIONS = {
            'pool_size': 10,
            'max_overflow': 20,
            'pool_pre_ping': True,  # Verificar conexiones antes de usarlas
        }
    else:
        # Opciones para SQLite
        SQLALCHEMY_ENGINE_OPTIONS = {
            'connect_args': {
                # timeout (in seconds) used by the sqlite3 driver while waiting for locks
                'timeout': int(os.getenv('SQLITE_TIMEOUT_SECONDS', 30)),
                # leave check_same_thread default unless explicitly overridden by env
                'check_same_thread': os.getenv('SQLITE_CHECK_SAME_THREAD', 'False').lower() in ('1', 'true', 'yes')
            }
        }

    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY', 'your-secret-key-change-this')
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=int(os.getenv('JWT_EXPIRATION_HOURS', 24)))


class DevelopmentConfig(Config):
    """Configuración para desarrollo"""
    DEBUG = True
    TESTING = False


class ProductionConfig(Config):
    """Configuración para producción"""
    DEBUG = False
    TESTING = False


def get_config():
    env = os.getenv('FLASK_ENV', 'development')
    if env == 'production':
        return ProductionConfig
    return DevelopmentConfig
