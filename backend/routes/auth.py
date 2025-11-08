from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token
from models import db, Usuario
from functools import wraps

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

@auth_bp.route('/login', methods=['POST'])
def login():
    """
    Endpoint: POST /api/auth/login
    Descripción: Autentica usuario y retorna JWT token
    Body: { "usuario": "admin", "password": "admin123" }
    Retorna: { "token": "jwt_token", "usuario": {...} }
    """
    data = request.get_json()
    
    if not data or not data.get('usuario') or not data.get('password'):
        return jsonify({'error': 'Usuario y contraseña requeridos'}), 400
    
    usuario = Usuario.query.filter_by(usuario=data['usuario']).first()
    
    if not usuario or not usuario.verify_password(data['password']):
        return jsonify({'error': 'Credenciales inválidas'}), 401
    
    if not usuario.activo:
        return jsonify({'error': 'Usuario inactivo'}), 401
    
    access_token = create_access_token(identity=usuario.id)
    
    return jsonify({
        'token': access_token,
        'usuario': usuario.to_dict()
    }), 200

@auth_bp.route('/me', methods=['GET'])
def get_current_user():
    """
    Endpoint: GET /api/auth/me
    Descripción: Obtiene datos del usuario autenticado
    Requiere: JWT token en header
    """
    from auth import token_required
    
    @token_required
    def _get_current_user(current_user):
        return jsonify(current_user.to_dict()), 200
    
    return _get_current_user()

@auth_bp.route('/logout', methods=['POST'])
def logout():
    """
    Endpoint: POST /api/auth/logout
    Descripción: Cierra sesión (el token se invalida en el cliente)
    """
    return jsonify({'message': 'Sesión cerrada'}), 200
