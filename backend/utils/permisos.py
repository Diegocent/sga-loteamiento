"""
Utilidades para validación de permisos
"""
from functools import wraps
from flask import request, jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from models import Usuario, db, ConfiguracionSistema
import json

def _get_permisos_config():
    """Obtiene la configuración de permisos desde la BD"""
    config = ConfiguracionSistema.query.filter_by(clave='permisos_pantallas').first()
    if config and config.tipo == 'json':
        if isinstance(config.valor, dict):
            return config.valor
        try:
            return json.loads(config.valor) if config.valor else {}
        except:
            return {}
    return {}

def tiene_permiso_pantalla(usuario: Usuario, pantalla_id: str, accion: str = 'listar') -> bool:
    """
    Verifica si un usuario tiene permiso para realizar una acción en una pantalla
    
    Args:
        usuario: Usuario a verificar
        pantalla_id: ID de la pantalla (ej: 'ventas', 'cobranzas')
        accion: Acción a verificar ('listar', 'agregar', 'ver', 'editar', 'eliminar')
    
    Returns:
        True si tiene permiso, False en caso contrario
    """
    # Administrador siempre tiene acceso total
    if usuario.nivel_acceso == 1:
        return True
    
    # Obtener permisos configurados
    permisos = _get_permisos_config()
    
    # Si no hay permisos configurados, todos tienen acceso
    if not permisos:
        return True
    
    # Obtener permisos de la pantalla
    pantalla_permisos = permisos.get(pantalla_id, {})
    
    # Si la pantalla no tiene permisos configurados, todos tienen acceso
    if not pantalla_permisos:
        return True
    
    # Obtener permisos del nivel de acceso del usuario
    nivel_permisos = pantalla_permisos.get(str(usuario.nivel_acceso), {})
    
    # Si el nivel no tiene permisos configurados, no tiene acceso
    if not nivel_permisos:
        return False
    
    # Verificar si la acción está permitida
    return nivel_permisos.get(accion, False)

def permiso_required(pantalla_id: str, accion: str = 'listar'):
    """
    Decorador para validar permisos en endpoints
    
    Args:
        pantalla_id: ID de la pantalla
        accion: Acción requerida ('listar', 'agregar', 'ver', 'editar', 'eliminar')
    """
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            verify_jwt_in_request()
            # La identidad del JWT se guarda como string (requerido por el claim "sub").
            try:
                current_user_id = int(get_jwt_identity())
            except (TypeError, ValueError):
                current_user_id = None
            usuario = Usuario.query.get(current_user_id) if current_user_id is not None else None
            
            if not usuario or not usuario.activo:
                return jsonify({'error': 'Usuario no encontrado o inactivo'}), 401
            
            if not tiene_permiso_pantalla(usuario, pantalla_id, accion):
                return jsonify({
                    'error': f'No tiene permiso para {accion} en {pantalla_id}'
                }), 403
            
            return f(current_user=usuario, *args, **kwargs)
        
        return decorated
    return decorator

