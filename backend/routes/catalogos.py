from flask import Blueprint, request, jsonify
from models import db, Fraccion, Manzana, Lote, Cliente, Vendedor, TipoComision, Usuario
from auth import token_required, admin_required, supervisor_required

catalogos_bp = Blueprint('catalogos', __name__, url_prefix='/api/catalogos')

# ============ FRACCIONES ============

@catalogos_bp.route('/fracciones', methods=['GET'])
@token_required
def get_fracciones(current_user):
    """GET /api/catalogos/fracciones - Lista todas las fracciones"""
    fracciones = Fraccion.query.all()
    return jsonify([f.to_dict() for f in fracciones]), 200

@catalogos_bp.route('/fracciones', methods=['POST'])
@supervisor_required
def create_fraccion(current_user):
    """POST /api/catalogos/fracciones - Crea nueva fracción"""
    data = request.get_json()
    
    fraccion = Fraccion(
        numero=data.get('numero'),
        nombre=data.get('nombre'),
        distrito=data.get('distrito'),
        departamento=data.get('departamento'),
        numero_finca=data.get('numero_finca'),
        numero_padron=data.get('numero_padron'),
        cantidad_manzanas=data.get('cantidad_manzanas'),
        cantidad_lotes=data.get('cantidad_lotes'),
        superficie_lotes=data.get('superficie_lotes'),
        superficie_calles=data.get('superficie_calles'),
        superficie_plaza=data.get('superficie_plaza'),
        resolucion_municipal=data.get('resolucion_municipal'),
        propietarios=data.get('propietarios'),
        comision_administracion=data.get('comision_administracion'),
        comision_venta=data.get('comision_venta'),
        cuotas_comision=data.get('cuotas_comision'),
        notas=data.get('notas')
    )
    
    db.session.add(fraccion)
    db.session.commit()
    
    return jsonify(fraccion.to_dict()), 201

@catalogos_bp.route('/fracciones/<int:id>', methods=['GET'])
@token_required
def get_fraccion(current_user, id):
    """GET /api/catalogos/fracciones/<id> - Obtiene detalles de fracción"""
    fraccion = Fraccion.query.get_or_404(id)
    return jsonify(fraccion.to_dict()), 200

@catalogos_bp.route('/fracciones/<int:id>', methods=['PUT'])
@supervisor_required
def update_fraccion(current_user, id):
    """PUT /api/catalogos/fracciones/<id> - Actualiza fracción"""
    fraccion = Fraccion.query.get_or_404(id)
    data = request.get_json()
    
    for key, value in data.items():
        if hasattr(fraccion, key):
            setattr(fraccion, key, value)
    
    db.session.commit()
    return jsonify(fraccion.to_dict()), 200

@catalogos_bp.route('/fracciones/<int:id>', methods=['DELETE'])
@admin_required
def delete_fraccion(current_user, id):
    """DELETE /api/catalogos/fracciones/<id> - Elimina fracción"""
    fraccion = Fraccion.query.get_or_404(id)
    db.session.delete(fraccion)
    db.session.commit()
    return '', 204

# ============ CLIENTES ============

@catalogos_bp.route('/clientes', methods=['GET'])
@token_required
def get_clientes(current_user):
    """GET /api/catalogos/clientes - Lista todos los clientes"""
    clientes = Cliente.query.all()
    return jsonify([c.to_dict() for c in clientes]), 200

@catalogos_bp.route('/clientes', methods=['POST'])
@token_required
def create_cliente(current_user):
    """POST /api/catalogos/clientes - Crea nuevo cliente"""
    data = request.get_json()
    
    cliente = Cliente(
        codigo=data.get('codigo'),
        nombre=data.get('nombre'),
        apellido=data.get('apellido'),
        cedula=data.get('cedula'),
        telefono_movil=data.get('telefono_movil'),
        pais=data.get('pais'),
        estado_civil=data.get('estado_civil'),
        direccion_particular=data.get('direccion_particular'),
        telefono_particular=data.get('telefono_particular'),
        notas=data.get('notas')
    )
    
    db.session.add(cliente)
    db.session.commit()
    
    return jsonify(cliente.to_dict()), 201

@catalogos_bp.route('/clientes/<int:id>', methods=['GET'])
@token_required
def get_cliente(current_user, id):
    """GET /api/catalogos/clientes/<id> - Obtiene detalles de cliente"""
    cliente = Cliente.query.get_or_404(id)
    return jsonify(cliente.to_dict()), 200

@catalogos_bp.route('/clientes/<int:id>', methods=['PUT'])
@token_required
def update_cliente(current_user, id):
    """PUT /api/catalogos/clientes/<id> - Actualiza cliente"""
    cliente = Cliente.query.get_or_404(id)
    data = request.get_json()
    
    for key, value in data.items():
        if hasattr(cliente, key):
            setattr(cliente, key, value)
    
    db.session.commit()
    return jsonify(cliente.to_dict()), 200

@catalogos_bp.route('/clientes/<int:id>', methods=['DELETE'])
@supervisor_required
def delete_cliente(current_user, id):
    """DELETE /api/catalogos/clientes/<id> - Elimina cliente"""
    cliente = Cliente.query.get_or_404(id)
    db.session.delete(cliente)
    db.session.commit()
    return '', 204

# ============ VENDEDORES ============

@catalogos_bp.route('/vendedores', methods=['GET'])
@token_required
def get_vendedores(current_user):
    """GET /api/catalogos/vendedores - Lista todos los vendedores"""
    vendedores = Vendedor.query.all()
    return jsonify([v.to_dict() for v in vendedores]), 200

@catalogos_bp.route('/vendedores', methods=['POST'])
@supervisor_required
def create_vendedor(current_user):
    """POST /api/catalogos/vendedores - Crea nuevo vendedor"""
    data = request.get_json()
    
    vendedor = Vendedor(
        codigo=data.get('codigo'),
        nombre=data.get('nombre'),
        cedula=data.get('cedula'),
        direccion=data.get('direccion'),
        telefono=data.get('telefono'),
        iniciales=data.get('iniciales'),
        activo=data.get('activo', True)
    )
    
    db.session.add(vendedor)
    db.session.commit()
    
    return jsonify(vendedor.to_dict()), 201

@catalogos_bp.route('/vendedores/<int:id>', methods=['PUT'])
@supervisor_required
def update_vendedor(current_user, id):
    """PUT /api/catalogos/vendedores/<id> - Actualiza vendedor"""
    vendedor = Vendedor.query.get_or_404(id)
    data = request.get_json()
    
    for key, value in data.items():
        if hasattr(vendedor, key):
            setattr(vendedor, key, value)
    
    db.session.commit()
    return jsonify(vendedor.to_dict()), 200

@catalogos_bp.route('/vendedores/<int:id>', methods=['DELETE'])
@admin_required
def delete_vendedor(current_user, id):
    """DELETE /api/catalogos/vendedores/<id> - Elimina vendedor"""
    vendedor = Vendedor.query.get_or_404(id)
    db.session.delete(vendedor)
    db.session.commit()
    return '', 204

# ============ TIPOS DE COMISIÓN ============

@catalogos_bp.route('/tipos-comision', methods=['GET'])
@token_required
def get_tipos_comision(current_user):
    """GET /api/catalogos/tipos-comision - Lista tipos de comisión"""
    tipos = TipoComision.query.all()
    return jsonify([t.to_dict() for t in tipos]), 200

@catalogos_bp.route('/tipos-comision', methods=['POST'])
@supervisor_required
def create_tipo_comision(current_user):
    """POST /api/catalogos/tipos-comision - Crea tipo de comisión"""
    data = request.get_json()
    
    tipo = TipoComision(
        codigo=data.get('codigo'),
        descripcion=data.get('descripcion'),
        porcentaje=data.get('porcentaje'),
        cuotas=data.get('cuotas'),
        vigente=data.get('vigente', True)
    )
    
    db.session.add(tipo)
    db.session.commit()
    
    return jsonify(tipo.to_dict()), 201

@catalogos_bp.route('/tipos-comision/<int:id>', methods=['PUT'])
@supervisor_required
def update_tipo_comision(current_user, id):
    """PUT /api/catalogos/tipos-comision/<id> - Actualiza tipo de comisión"""
    tipo = TipoComision.query.get_or_404(id)
    data = request.get_json()
    
    for key, value in data.items():
        if hasattr(tipo, key):
            setattr(tipo, key, value)
    
    db.session.commit()
    return jsonify(tipo.to_dict()), 200

@catalogos_bp.route('/tipos-comision/<int:id>', methods=['DELETE'])
@admin_required
def delete_tipo_comision(current_user, id):
    """DELETE /api/catalogos/tipos-comision/<id> - Elimina tipo de comisión"""
    tipo = TipoComision.query.get_or_404(id)
    db.session.delete(tipo)
    db.session.commit()
    return '', 204

# ============ USUARIOS ============

@catalogos_bp.route('/usuarios', methods=['GET'])
@admin_required
def get_usuarios(current_user):
    """GET /api/catalogos/usuarios - Lista todos los usuarios (solo admin)"""
    usuarios = Usuario.query.all()
    return jsonify([u.to_dict() for u in usuarios]), 200

@catalogos_bp.route('/usuarios', methods=['POST'])
@admin_required
def create_usuario(current_user):
    """POST /api/catalogos/usuarios - Crea nuevo usuario"""
    data = request.get_json()
    
    usuario = Usuario(
        usuario=data.get('usuario'),
        nombre=data.get('nombre'),
        iniciales=data.get('iniciales'),
        nivel_acceso=data.get('nivel_acceso', 4),
        activo=data.get('activo', True)
    )
    usuario.set_password(data.get('password'))
    
    db.session.add(usuario)
    db.session.commit()
    
    return jsonify(usuario.to_dict()), 201

@catalogos_bp.route('/usuarios/<int:id>', methods=['PUT'])
@admin_required
def update_usuario(current_user, id):
    """PUT /api/catalogos/usuarios/<id> - Actualiza usuario"""
    usuario = Usuario.query.get_or_404(id)
    data = request.get_json()
    
    if 'password' in data:
        usuario.set_password(data['password'])
    
    for key, value in data.items():
        if key != 'password' and hasattr(usuario, key):
            setattr(usuario, key, value)
    
    db.session.commit()
    return jsonify(usuario.to_dict()), 200

@catalogos_bp.route('/usuarios/<int:id>', methods=['DELETE'])
@admin_required
def delete_usuario(current_user, id):
    """DELETE /api/catalogos/usuarios/<id> - Elimina usuario"""
    usuario = Usuario.query.get_or_404(id)
    db.session.delete(usuario)
    db.session.commit()
    return '', 204
