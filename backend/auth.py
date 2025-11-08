from functools import wraps
from flask import request, jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from models import Usuario, db

def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        verify_jwt_in_request()
        current_user_id = get_jwt_identity()
        usuario = Usuario.query.get(current_user_id)
        
        if not usuario or not usuario.activo:
            return jsonify({'error': 'Usuario no encontrado o inactivo'}), 401
        
        return f(current_user=usuario, *args, **kwargs)
    
    return decorated

def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        verify_jwt_in_request()
        current_user_id = get_jwt_identity()
        usuario = Usuario.query.get(current_user_id)
        
        if not usuario or usuario.nivel_acceso != 1:
            return jsonify({'error': 'Solo administradores pueden acceder'}), 403
        
        return f(current_user=usuario, *args, **kwargs)
    
    return decorated

def supervisor_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        verify_jwt_in_request()
        current_user_id = get_jwt_identity()
        usuario = Usuario.query.get(current_user_id)
        
        if not usuario or usuario.nivel_acceso > 2:
            return jsonify({'error': 'Solo supervisores y administradores'}), 403
        
        return f(current_user=usuario, *args, **kwargs)
    
    return decorated
