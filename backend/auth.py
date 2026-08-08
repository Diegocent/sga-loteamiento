from functools import wraps
from flask import request, jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from models import Usuario, db

def _usuario_actual():
    """La identidad del JWT se guarda como string (requerido por el claim "sub")."""
    current_user_id = get_jwt_identity()
    try:
        return Usuario.query.get(int(current_user_id))
    except (TypeError, ValueError):
        return None

def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        verify_jwt_in_request()
        usuario = _usuario_actual()
        
        if not usuario or not usuario.activo:
            return jsonify({'error': 'Usuario no encontrado o inactivo'}), 401
        
        return f(current_user=usuario, *args, **kwargs)
    
    return decorated

def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        verify_jwt_in_request()
        usuario = _usuario_actual()
        
        if not usuario or usuario.nivel_acceso != 1:
            return jsonify({'error': 'Solo administradores pueden acceder'}), 403
        
        return f(current_user=usuario, *args, **kwargs)
    
    return decorated

def supervisor_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        verify_jwt_in_request()
        usuario = _usuario_actual()
        
        if not usuario or usuario.nivel_acceso > 2:
            return jsonify({'error': 'Solo supervisores y administradores'}), 403
        
        return f(current_user=usuario, *args, **kwargs)
    
    return decorated
