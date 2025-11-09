from flask import Blueprint, request, jsonify
from datetime import datetime, date
from models import db, Fraccion, Manzana, Lote, Cliente, Vendedor, TipoComision, Usuario, Pais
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

# ============ LOTES ============

@catalogos_bp.route('/lotes', methods=['GET'])
@token_required
def get_lotes(current_user):
    """GET /api/catalogos/lotes - Lista todos los lotes"""
    lotes = Lote.query.all()
    return jsonify([l.to_dict() for l in lotes]), 200


@catalogos_bp.route('/lotes', methods=['POST'])
@supervisor_required
def create_lote(current_user):
    """POST /api/catalogos/lotes - Crea nuevo lote"""
    data = request.get_json()
    # Expecting payload with: fraccion_id, manzana (numero), numero (lote), cuenta_catastral,
    # precio, estado, frente, fondo, lado_a, lado_b, lado_x, lindero_*, notas/observaciones

    fraccion_id = data.get('fraccion_id')
    manzana_num = data.get('manzana')

    if not fraccion_id or manzana_num is None:
        return jsonify({'error': 'fraccion_id y manzana son requeridos'}), 400

    # Find or create the Manzana for this fraccion
    manzana = Manzana.query.filter_by(fraccion_id=fraccion_id, numero=manzana_num).first()
    if not manzana:
        manzana = Manzana(fraccion_id=fraccion_id, numero=manzana_num)
        db.session.add(manzana)
        db.session.commit()

    lote = Lote(
        manzana_id=manzana.id,
        numero=data.get('numero'),
        cuenta_catastral=data.get('cuenta_catastral'),
        precio=data.get('precio') or 0,
        estado=data.get('estado', 'Libre'),
        frente=data.get('frente'),
        fondo=data.get('fondo'),
        lado_a=data.get('lado_a'),
        lado_b=data.get('lado_b'),
        lado_x=data.get('lado_x'),
        lindero_norte=data.get('lindero_norte'),
        lindero_sur=data.get('lindero_sur'),
        lindero_este=data.get('lindero_este'),
        lindero_oeste=data.get('lindero_oeste'),
        notas=data.get('notas') or data.get('observaciones')
    )

    db.session.add(lote)
    db.session.commit()

    return jsonify(lote.to_dict()), 201


@catalogos_bp.route('/lotes/<int:id>', methods=['GET'])
@token_required
def get_lote(current_user, id):
    """GET /api/catalogos/lotes/<id> - Obtiene detalle de lote"""
    lote = Lote.query.get_or_404(id)
    return jsonify(lote.to_dict()), 200


@catalogos_bp.route('/lotes/<int:id>', methods=['PUT'])
@supervisor_required
def update_lote(current_user, id):
    """PUT /api/catalogos/lotes/<id> - Actualiza lote"""
    lote = Lote.query.get_or_404(id)
    data = request.get_json()

    for key, value in data.items():
        if hasattr(lote, key):
            setattr(lote, key, value)

    db.session.commit()
    return jsonify(lote.to_dict()), 200


@catalogos_bp.route('/lotes/<int:id>', methods=['DELETE'])
@admin_required
def delete_lote(current_user, id):
    """DELETE /api/catalogos/lotes/<id> - Elimina lote"""
    lote = Lote.query.get_or_404(id)
    db.session.delete(lote)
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
    
    # Create client without codigo; codigo will be set to the generated id after commit
    cliente = Cliente(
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

    # Set codigo to the generated id (as string) so it is auto-generated and not user-provided
    try:
        cliente.codigo = str(cliente.id)
        db.session.commit()
    except Exception:
        db.session.rollback()

    return jsonify(cliente.to_dict()), 201

# ============ PAISES ============


@catalogos_bp.route('/paises', methods=['GET'])
@token_required
def get_paises(current_user):
    """GET /api/catalogos/paises - Lista todos los paises"""
    paises = Pais.query.order_by(Pais.nombre).all()
    return jsonify([p.to_dict() for p in paises]), 200


@catalogos_bp.route('/paises', methods=['POST'])
@supervisor_required
def create_pais(current_user):
    """POST /api/catalogos/paises - Crea nuevo pais"""
    data = request.get_json()
    nombre = data.get('nombre')
    if not nombre:
        return jsonify({'error': 'Nombre requerido'}), 400

    pais = Pais(nombre=nombre, codigo=data.get('codigo'), activo=data.get('activo', True))
    db.session.add(pais)
    db.session.commit()
    return jsonify(pais.to_dict()), 201


@catalogos_bp.route('/paises/<int:id>', methods=['DELETE'])
@admin_required
def delete_pais(current_user, id):
    """DELETE /api/catalogos/paises/<id> - Elimina pais"""
    pais = Pais.query.get_or_404(id)
    db.session.delete(pais)
    db.session.commit()
    return '', 204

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
    # Create vendedor without codigo; codigo will be set to the generated id after commit
    vendedor = Vendedor(
        nombre=data.get('nombre'),
        cedula=data.get('cedula'),
        direccion=data.get('direccion'),
        telefono=data.get('telefono'),
        iniciales=data.get('iniciales'),
        activo=data.get('activo', True)
    )

    db.session.add(vendedor)
    db.session.commit()

    # Set codigo to generated id (string)
    try:
        vendedor.codigo = str(vendedor.id)
        db.session.commit()
    except Exception:
        db.session.rollback()

    return jsonify(vendedor.to_dict()), 201


@catalogos_bp.route('/vendedores/<int:id>', methods=['GET'])
@token_required
def get_vendedor(current_user, id):
    """GET /api/catalogos/vendedores/<id> - Obtiene detalles de vendedor"""
    vendedor = Vendedor.query.get_or_404(id)
    return jsonify(vendedor.to_dict()), 200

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


@catalogos_bp.route('/tipos-comision/<int:id>', methods=['GET'])
@token_required
def get_tipo_comision(current_user, id):
    """GET /api/catalogos/tipos-comision/<id> - Obtiene detalle de tipo de comisión"""
    tipo = TipoComision.query.get_or_404(id)
    return jsonify(tipo.to_dict()), 200


@catalogos_bp.route('/tipos-comision', methods=['GET'])
@token_required
def get_tipos_comision(current_user):
    """GET /api/catalogos/tipos-comision - Lista todos los tipos de comisión"""
    tipos = TipoComision.query.order_by(TipoComision.id.desc()).all()
    return jsonify([t.to_dict() for t in tipos]), 200


@catalogos_bp.route('/tipos-comision', methods=['POST'])
@supervisor_required
def create_tipo_comision(current_user):
    """POST /api/catalogos/tipos-comision - Crea nuevo tipo de comisión"""
    data = request.get_json() or {}

    # Field-level validation and coercion
    errors = {}

    descripcion = data.get('descripcion')
    porcentaje = data.get('porcentaje')
    cuotas = data.get('cuotas')
    vigente = data.get('vigente', True)
    fecha_desde_raw = data.get('fecha_desde')
    provided_codigo = data.get('codigo')

    # descripcion: optional but trim if provided
    if descripcion is not None and not str(descripcion).strip():
        errors['descripcion'] = 'Descripcion no puede estar vacía'

    # porcentaje: coerce to float
    if porcentaje is None or porcentaje == '':
        porcentaje_val = 0
    else:
        try:
            porcentaje_val = float(porcentaje)
        except Exception:
            errors['porcentaje'] = 'Porcentaje debe ser un número'

    # cuotas: optional but if present coerce to int
    if cuotas is None or cuotas == '':
        cuotas_val = None
    else:
        try:
            cuotas_val = int(cuotas)
        except Exception:
            errors['cuotas'] = 'Cuotas debe ser un entero'

    # fecha_desde: accept ISO date string YYYY-MM-DD or a date object
    fecha_desde_val = None
    if fecha_desde_raw:
        if isinstance(fecha_desde_raw, date):
            fecha_desde_val = fecha_desde_raw
        else:
            try:
                # allow 'YYYY-MM-DD' format
                fecha_desde_val = datetime.strptime(str(fecha_desde_raw), '%Y-%m-%d').date()
            except Exception:
                errors['fecha_desde'] = "fecha_desde debe tener formato 'YYYY-MM-DD'"

    # If validation errors, return 400 with per-field messages
    if errors:
        return jsonify({'errors': errors}), 400

    # Ensure 'codigo' is never None because DB requires it (nullable=False and unique)
    if provided_codigo:
        codigo_val = provided_codigo
    else:
        # temporary unique placeholder to satisfy NOT NULL and UNIQUE constraints
        import time
        codigo_val = f"TMP-{int(time.time() * 1000)}"

    tipo = TipoComision(
        codigo=codigo_val,
        descripcion=descripcion,
        porcentaje=porcentaje_val,
        cuotas=cuotas_val,
        vigente=bool(vigente),
        fecha_desde=fecha_desde_val
    )

    try:
        db.session.add(tipo)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'Error al crear TipoComision', 'detail': str(e)}), 500

    # If codigo was not provided by caller, overwrite the temporary codigo with the generated id
    if not provided_codigo:
        try:
            tipo.codigo = str(tipo.id)
            db.session.commit()
        except Exception:
            db.session.rollback()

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


@catalogos_bp.route('/usuarios/<int:id>', methods=['GET'])
@admin_required
def get_usuario(current_user, id):
    """GET /api/catalogos/usuarios/<id> - Obtiene detalle de usuario (solo admin)"""
    usuario = Usuario.query.get_or_404(id)
    return jsonify(usuario.to_dict()), 200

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
