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
    # Prefer an explicit DATABASE_URL env var; otherwise use backend/db.sqlite
    # En Tauri, la base de datos debe estar en la carpeta de recursos de la aplicación
    if os.getenv('TAURI_APP_RESOURCE_DIR'):
        # Modo Tauri: usar la carpeta de recursos
        resource_dir = os.getenv('TAURI_APP_RESOURCE_DIR')
        default_sqlite_path = os.path.join(resource_dir, 'db.sqlite')
    else:
        # Modo desarrollo normal
        default_sqlite_path = os.path.join(basedir, 'db.sqlite')
    
    SQLALCHEMY_DATABASE_URI = os.getenv('DATABASE_URL', f'sqlite:///{default_sqlite_path}')

    # Engine options: set a reasonable timeout (seconds) and allow check_same_thread
    # to be controlled by SQLAlchemy/SQLite driver. Individual PRAGMAs are applied
    # per-connection in the application using SQLAlchemy events.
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
