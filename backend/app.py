import logging
import os
from dotenv import load_dotenv

# Antes de leer Config: así DATABASE_URL del .env aplica al arrancar sin Tauri.
# Si ya viene en el entorno (p. ej. tauri:dev), load_dotenv no la sobrescribe por defecto.
load_dotenv()

from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import get_config
from models import db, bcrypt, Usuario
from datetime import datetime

# Apply per-connection SQLite PRAGMAs (journal_mode=WAL, foreign_keys, busy_timeout,
# synchronous) using SQLAlchemy events. This runs only for sqlite3 connections and
# is safe to keep enabled even if the project uses a different database engine.
from sqlalchemy import event
from sqlalchemy.engine import Engine
import sqlite3


@event.listens_for(Engine, "connect")
def _set_sqlite_pragma(dbapi_connection, connection_record):
    # Only apply for sqlite3 connections (not PostgreSQL)
    if isinstance(dbapi_connection, sqlite3.Connection):
        cursor = dbapi_connection.cursor()
        try:
            # Enable WAL for better concurrency
            cursor.execute("PRAGMA journal_mode=WAL;")
        except Exception:
            # Not critical; continue
            pass
        try:
            cursor.execute("PRAGMA foreign_keys=ON;")
        except Exception:
            pass
        try:
            cursor.execute("PRAGMA synchronous=NORMAL;")
        except Exception:
            pass
        try:
            # busy_timeout expects milliseconds
            cursor.execute("PRAGMA busy_timeout=30000;")
        except Exception:
            pass
        finally:
            cursor.close()

# Crear aplicación
app = Flask(__name__)

# Configuración
app.config.from_object(get_config())

# Inicializar extensiones
db.init_app(app)
bcrypt.init_app(app)
jwt = JWTManager(app)
# Enable CORS for all routes and origins (helps ensure error responses also include CORS headers)
CORS(app, resources={r"/*": {"origins": "*"}}, supports_credentials=True)

# Registrar blueprints (rutas)
from routes.auth import auth_bp
from routes.ventas import ventas_bp
from routes.cobranzas import cobranzas_bp
from routes.catalogos import catalogos_bp
from routes.reportes import reportes_bp
from routes.cierre_caja import cierre_caja_bp
from routes.dashboard import dashboard_bp
from routes.configuracion import configuracion_bp

app.register_blueprint(auth_bp)
app.register_blueprint(ventas_bp)
app.register_blueprint(cobranzas_bp)
app.register_blueprint(catalogos_bp)
app.register_blueprint(reportes_bp)
app.register_blueprint(cierre_caja_bp)
app.register_blueprint(dashboard_bp)
app.register_blueprint(configuracion_bp)

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'ok',
        'timestamp': datetime.utcnow().isoformat(),
        # Comprobar en el navegador / Postman: si falta catalogos_lotes_revision, no es este backend.
        'catalogos_lotes_revision': 3,
        'catalogos_lotes_incluye_propietario': True,
    })

@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Endpoint no encontrado'}), 404

@app.errorhandler(500)
def internal_error(error):
    """Maneja errores 500 y previene que el servidor se cierre"""
    import logging
    import traceback
    
    logger = logging.getLogger(__name__)
    try:
        db.session.rollback()
    except Exception as e:
        logger.error(f"Error al hacer rollback: {e}")
    
    # Log del error completo
    logger.error(f"Error 500: {str(error)}")
    logger.error(f"Traceback: {traceback.format_exc()}")
    
    # Include error detail to help debugging only when app is in debug mode
    payload = {'error': 'Error interno del servidor'}
    if app.debug:
        try:
            payload['detail'] = str(error)
        except Exception:
            payload['detail'] = None
    return jsonify(payload), 500

# Manejador global de excepciones no capturadas
@app.errorhandler(Exception)
def handle_exception(e):
    """Maneja todas las excepciones no capturadas y previene que el servidor se cierre"""
    import logging
    import traceback
    
    logger = logging.getLogger(__name__)
    
    # Log del error completo
    logger.error(f"Excepción no capturada: {type(e).__name__}: {str(e)}")
    logger.error(f"Traceback completo:\n{traceback.format_exc()}")
    
    # Intentar hacer rollback de la sesión
    try:
        db.session.rollback()
    except Exception as rollback_error:
        logger.error(f"Error al hacer rollback después de excepción: {rollback_error}")
    
    # Retornar respuesta de error sin cerrar el servidor
    payload = {'error': 'Error interno del servidor'}
    if app.debug:
        try:
            payload['detail'] = str(e)
            payload['type'] = type(e).__name__
        except Exception:
            pass
    
    return jsonify(payload), 500

def create_app():
    """Factory function para crear la aplicación"""
    with app.app_context():
        db.create_all()

        try:
            db_uri = app.config.get("SQLALCHEMY_DATABASE_URI", "")
            from utils.sqlite_migrations import (
                run_pending_sqlite_migrations_from_uri,
                sqlite_db_path_from_uri,
            )

            if sqlite_db_path_from_uri(db_uri):
                n = run_pending_sqlite_migrations_from_uri(
                    db_uri, logger=logging.getLogger("sqlite_migrations")
                )
                if n:
                    print(f"[OK] Migraciones SQLite aplicadas: {n} nueva(s)")
        except Exception as e:
            print(f"[WARNING] Migraciones SQLite no aplicadas: {e}")
        
        # Crear usuarios por defecto si no existen
        admin_existente = Usuario.query.filter_by(usuario='admin').first()
        if not admin_existente:
            admin = Usuario(
                usuario='admin',
                nombre='Administrador',
                iniciales='ADM',
                nivel_acceso=1,
                activo=True
            )
            admin.set_password('admin123')
            db.session.add(admin)
            
            usuario_existente = Usuario.query.filter_by(usuario='usuario').first()
            if not usuario_existente:
                usuario = Usuario(
                    usuario='usuario',
                    nombre='Usuario Operador',
                    iniciales='USU',
                    nivel_acceso=3,
                    activo=True
                )
                usuario.set_password('usuario123')
                db.session.add(usuario)
            
            db.session.commit()
            
            # Verificar que se crearon correctamente
            admin_verificado = Usuario.query.filter_by(usuario='admin').first()
            if admin_verificado and admin_verificado.verify_password('admin123'):
                print("[OK] Usuarios por defecto creados correctamente")
            else:
                print("[WARNING] Usuarios creados pero la verificacion de contrasena fallo")
                if admin_verificado:
                    admin_verificado.set_password('admin123')
                    db.session.commit()
                    print("[OK] Contrasena del admin corregida")
        
        # Iniciar scheduler de backups automáticos (solo si es SQLite)
        try:
            db_uri = app.config.get('SQLALCHEMY_DATABASE_URI', '')
            if db_uri.startswith('sqlite:///'):
                from utils.backup_scheduler import iniciar_scheduler_backup
                iniciar_scheduler_backup(app)
        except Exception as e:
            print(f"[WARNING] No se pudo iniciar el scheduler de backups: {e}")
    
    return app

if __name__ == '__main__':
    create_app()
    print("Iniciando SERINMSA Backend...")
    print("Documentación API: http://localhost:5000/api/docs")
    print("Servidor: http://localhost:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)
