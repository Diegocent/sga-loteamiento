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
    try:
        data = request.get_json()
        print(f"[LOGIN] Intento de login recibido. Data: {data}")
        
        if not data:
            print("[LOGIN] Error: No se recibió data")
            return jsonify({'error': 'Usuario y contraseña requeridos'}), 400
        
        usuario_input = data.get('usuario')
        password_input = data.get('password')
        
        if not usuario_input or not password_input:
            print(f"[LOGIN] Error: Faltan credenciales. Usuario: {usuario_input}, Password: {'*' * len(password_input) if password_input else 'None'}")
            return jsonify({'error': 'Usuario y contraseña requeridos'}), 400
        
        print(f"[LOGIN] Buscando usuario: {usuario_input}")
        usuario = Usuario.query.filter_by(usuario=usuario_input).first()
        
        if not usuario:
            print(f"[LOGIN] Error: Usuario '{usuario_input}' no encontrado")
            return jsonify({'error': 'Credenciales inválidas'}), 401
        
        print(f"[LOGIN] Usuario encontrado: {usuario.usuario} (ID: {usuario.id}, Activo: {usuario.activo})")
        print(f"[LOGIN] Password hash almacenado: {usuario.password_hash[:50]}...")
        print(f"[LOGIN] Longitud del password recibido: {len(password_input)}")
        
        password_ok = usuario.verify_password(password_input)
        print(f"[LOGIN] Verificación de contraseña: {password_ok}")
        
        if not password_ok:
            print(f"[LOGIN] Error: Contraseña incorrecta para usuario '{usuario_input}'")
            print(f"[LOGIN] Intentando verificar con contraseña sin espacios...")
            # Intentar verificar sin espacios al inicio/final por si acaso
            password_trimmed = password_input.strip()
            if password_trimmed != password_input:
                password_ok_trimmed = usuario.verify_password(password_trimmed)
                print(f"[LOGIN] Verificación con contraseña sin espacios: {password_ok_trimmed}")
                if password_ok_trimmed:
                    password_ok = True
            
            if not password_ok:
                return jsonify({'error': 'Credenciales inválidas'}), 401
        
        if not usuario.activo:
            print(f"[LOGIN] Error: Usuario '{usuario_input}' está inactivo")
            return jsonify({'error': 'Usuario inactivo'}), 401
        
        # La identidad del JWT debe ser un string (lo exige el claim "sub" del estándar JWT).
        access_token = create_access_token(identity=str(usuario.id))
        print(f"[LOGIN] Login exitoso para usuario '{usuario_input}' (ID: {usuario.id})")
        
        # Asegurar que usuario.to_dict() devuelve todos los campos necesarios
        usuario_dict = usuario.to_dict()
        print(f"[LOGIN] Datos del usuario a devolver: {list(usuario_dict.keys())}")
        
        # Verificar que el token se creó correctamente
        if not access_token:
            print("[LOGIN] ERROR: Token no se creó correctamente")
            return jsonify({'error': 'Error al generar token de acceso'}), 500
        
        response_data = {
            'token': access_token,
            'usuario': usuario_dict
        }
        
        print(f"[LOGIN] Respuesta preparada con token y usuario (ID: {usuario_dict.get('id')})")
        return jsonify(response_data), 200
    except Exception as e:
        print(f"[LOGIN] Error inesperado: {str(e)}")
        import traceback
        traceback.print_exc()
        # Asegurar rollback en caso de error
        try:
            db.session.rollback()
        except Exception as rollback_error:
            print(f"[LOGIN] Error al hacer rollback: {rollback_error}")
        return jsonify({'error': 'Error interno del servidor'}), 500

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
