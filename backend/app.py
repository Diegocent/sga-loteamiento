import os
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from dotenv import load_dotenv
from config import get_config
from models import db, bcrypt, Usuario
from datetime import datetime

# Cargar variables de entorno
load_dotenv()

# Crear aplicación
app = Flask(__name__)

# Configuración
app.config.from_object(get_config())

# Inicializar extensiones
db.init_app(app)
bcrypt.init_app(app)
jwt = JWTManager(app)
CORS(app)

# Registrar blueprints (rutas)
from routes.auth import auth_bp
from routes.ventas import ventas_bp
from routes.cobranzas import cobranzas_bp
from routes.catalogos import catalogos_bp
from routes.reportes import reportes_bp
from routes.cierre_caja import cierre_caja_bp

app.register_blueprint(auth_bp)
app.register_blueprint(ventas_bp)
app.register_blueprint(cobranzas_bp)
app.register_blueprint(catalogos_bp)
app.register_blueprint(reportes_bp)
app.register_blueprint(cierre_caja_bp)

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'ok',
        'timestamp': datetime.utcnow().isoformat()
    })

@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Endpoint no encontrado'}), 404

@app.errorhandler(500)
def internal_error(error):
    db.session.rollback()
    return jsonify({'error': 'Error interno del servidor'}), 500

def create_app():
    """Factory function para crear la aplicación"""
    with app.app_context():
        db.create_all()
        
        # Crear usuarios por defecto si no existen
        if Usuario.query.count() == 0:
            admin = Usuario(
                usuario='admin',
                nombre='Administrador',
                iniciales='ADM',
                nivel_acceso=1,
                activo=True
            )
            admin.set_password('admin123')
            
            usuario = Usuario(
                usuario='usuario',
                nombre='Usuario Operador',
                iniciales='USU',
                nivel_acceso=3,
                activo=True
            )
            usuario.set_password('usuario123')
            
            db.session.add(admin)
            db.session.add(usuario)
            db.session.commit()
            
            print("✓ Usuarios por defecto creados")
    
    return app

if __name__ == '__main__':
    create_app()
    print("Iniciando SERINMSA Backend...")
    print("Documentación API: http://localhost:5000/api/docs")
    print("Servidor: http://localhost:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)
