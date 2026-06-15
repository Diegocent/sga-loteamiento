import json
import re
from collections import defaultdict
from flask import Blueprint, request, jsonify, Response
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import joinedload
from datetime import datetime, date
import logging
import traceback
from models import db, Fraccion, Manzana, Lote, Cliente, Vendedor, Cobrador, TipoComision, Usuario, Pais, Interes, Venta, Cobranza, CierreCaja
from auth import token_required, admin_required
from utils.permisos import permiso_required
from routes.cobranzas import _saldo_pendiente_operacion_venta

logger = logging.getLogger(__name__)

def ensure_unique_initials(model_class, initials, exclude_id=None):
    """Helper: Ensure initials are unique for the given model.
    If duplicates exist, appends a number (e.g., LV -> LV1 -> LV2).
    """
    if not initials:
        return initials
    
    base_initials = initials
    counter = 1
    
    while True:
        query = model_class.query.filter_by(iniciales=initials)
        if exclude_id:
            query = query.filter(model_class.id != exclude_id)
            
        if not query.first():
            return initials
            
        initials = f"{base_initials}{counter}"
        counter += 1

catalogos_bp = Blueprint('catalogos', __name__, url_prefix='/api/catalogos')

OPTIONAL_CLIENT_TEXT_KEYS = frozenset({
    'ciudad',
    'ruc',
    'direccion_particular',
    'telefono_particular',
    'direccion_laboral',
    'telefono_laboral',
    'telefono_movil',
    'titulo',
    'notas',
    'estado_civil',
    'sexo',
    'cedula',
})

# Campos NOT NULL en BD que se guardan como cadena vacía si llegan vacíos/None.
NOT_NULL_CLIENT_TEXT_KEYS = frozenset({'nombre', 'apellido'})


def _optional_client_str(value):
    """Direcciones y teléfonos: cadena vacía → None."""
    if value is None:
        return None
    s = str(value).strip()
    return s if s else None


def _estado_venta_cancelada(estado):
    """True si la venta no debe usarse como comprador 'vigente' (variantes típicas en BD)."""
    if estado is None:
        return False
    s = str(estado).strip().lower()
    return s in ('cancelado', 'cancelada', 'anulado', 'anulada')


def _estado_venta_con_propietario_vigente(estado):
    """Estados que sí representan propietario actual del lote."""
    if estado is None:
        return False
    s = str(estado).strip().lower()
    if s in ('vendido', 'activa', 'activo', 'finalizado', 'finalizada'):
        return True
    # Estados no vigentes para inferir propietario
    if s in ('inactiva', 'inactivo', 'pendiente', 'borrador'):
        return False
    return not _estado_venta_cancelada(s)


def _nombre_cliente_venta(cliente_id, cliente_obj=None):
    cli = cliente_obj
    if not cli and cliente_id:
        cli = Cliente.query.get(cliente_id)
    if not cli:
        return None
    base = f"{(cli.nombre or '').strip()} {(cli.apellido or '').strip()}".strip()
    if base:
        return base
    cod = (getattr(cli, "codigo", None) or "").strip()
    if cod:
        return cod
    ced = (getattr(cli, "cedula", None) or "").strip()
    if ced:
        return ced
    return f"Cliente #{cli.id}" if cli.id else None


def _norm_fraccion_seg(val):
    s = str(val).strip().lower()
    if re.fullmatch(r"\d+", s):
        return str(int(s))
    return s


def _norm_numero_lote_seg(val):
    s = str(val).strip().lower()
    if re.fullmatch(r"\d+", s):
        return str(int(s))
    return s


def _manzana_equiv(manzana_cat, mz_desde_venta):
    """Catálogo puede tener manzana 5 (int) y número de venta 5F o 05."""
    sa = str(manzana_cat).strip().lower() if manzana_cat is not None else ""
    sb = str(mz_desde_venta).strip().lower() if mz_desde_venta is not None else ""
    if not sa and not sb:
        return True
    if sa == sb:
        return True
    da = re.sub(r"[^0-9]", "", sa)
    db = re.sub(r"[^0-9]", "", sb)
    if da and db and da == db:
        return True
    try:
        if int(float(sa)) == int(float(sb)):
            return True
    except (ValueError, TypeError):
        pass
    return False


def _partes_numero_venta(numero_venta):
    """Devuelve (fracción_norm, manzana_raw_lc, lote_norm) o None. Sufijo = último tramo tras 3 primeros."""
    if numero_venta is None:
        return None
    s = str(numero_venta).strip()
    if not s:
        return None
    parts = s.split("-")
    # Aceptar 3+ tramos (fracción-manzana-lote) o 4+ con sufijo (formato estándar de ventas).
    if len(parts) < 3:
        return None
    fr_raw, mz_raw, ln_raw = parts[0], parts[1], parts[2]
    if not str(fr_raw).strip() or not str(mz_raw).strip() or not str(ln_raw).strip():
        return None
    return (
        _norm_fraccion_seg(fr_raw),
        str(mz_raw).strip().lower(),
        _norm_numero_lote_seg(ln_raw),
    )


def _clave_fraccion_lote_desde_lote(lote):
    try:
        m = lote.manzana
        if not m or not m.fraccion:
            return None
        fr = _norm_fraccion_seg(m.fraccion.numero)
        ln = _norm_numero_lote_seg(lote.numero)
        return fr, ln
    except Exception:
        return None


def _elegir_venta_desde_lista(ventas_ordenadas):
    """Lista ya ordenada por fecha desc, id desc."""
    for v in ventas_ordenadas:
        if _estado_venta_con_propietario_vigente(v.estado):
            return v
    return None


def _index_ventas_por_fraccion_y_numero_lote():
    """Agrupa ventas por (fracción normalizada, número de lote normalizado), orden global fecha desc."""
    by_fl = defaultdict(list)
    ventas = (
        Venta.query.options(joinedload(Venta.cliente))
        .order_by(Venta.fecha.desc(), Venta.id.desc())
        .all()
    )
    for v in ventas:
        p = _partes_numero_venta(v.numero_venta)
        if not p:
            continue
        fr_n, mz_v, ln_n = p
        by_fl[(fr_n, ln_n)].append((v, mz_v))
    return by_fl


def _enriquecer_propietario_desde_numero_venta(lotes, prop_map):
    """Si falta nombre o no hay venta por lote_id, cruza por número de venta vs catálogo (manzana 5 vs 5F)."""
    if not lotes:
        return
    by_fl = _index_ventas_por_fraccion_y_numero_lote()
    for lote in lotes:
        info = prop_map.get(lote.id) or {}
        if (info.get("ultimo_propietario") or "").strip():
            continue
        m = getattr(lote, "manzana", None)
        if not m or not getattr(m, "fraccion", None):
            continue
        fl = _clave_fraccion_lote_desde_lote(lote)
        if not fl:
            continue
        cands = by_fl.get(fl) or []
        if not cands:
            continue
        mz_cat = m.numero
        matched = [pair for pair in cands if _manzana_equiv(mz_cat, pair[1])]
        if not matched and len(cands) == 1:
            matched = cands
        if not matched:
            continue
        ventas_ord = [pair[0] for pair in matched]
        chosen = _elegir_venta_desde_lista(ventas_ord)
        if not chosen:
            continue
        nombre = _nombre_cliente_venta(chosen.cliente_id, chosen.cliente)
        prop_map[lote.id] = {
            "ultimo_propietario": nombre,
            "propietario_cliente_id": chosen.cliente_id,
            "venta_id": chosen.id,
        }


def _estado_lote_con_finalizacion(lote, prop_info):
    """Muestra Finalizado cuando el lote está vendido y la operación (venta vinculada) no tiene saldo pendiente."""
    base = lote.estado
    if not base:
        return base
    b = str(base).strip().lower()
    if b == 'finalizado':
        return base
    if b != 'vendido':
        return base
    vid = (prop_info or {}).get('venta_id')
    if not vid:
        return base
    try:
        saldo = _saldo_pendiente_operacion_venta(int(vid))
    except Exception:
        return base
    if saldo is not None and float(saldo) <= 0.01:
        return 'finalizado'
    return base


def _ultimo_comprador_por_lote_ids(lote_ids):
    """Último comprador por lote según ventas (fecha más reciente, empate por id).

    Primero toma la última venta **no cancelada/anulada** (cualquier otro estado cuenta).
    Si no hay ninguna no cancelada, usa la última venta aunque esté cancelada (mejor que vacío).
    Así se cubren BD con 'Cancelada', 'cancelado', etc., y lotes con solo historial cancelado.
    """
    if not lote_ids:
        return {}
    ventas = (
        Venta.query.options(joinedload(Venta.cliente))
        .filter(Venta.lote_id.in_(lote_ids))
        .order_by(Venta.fecha.desc(), Venta.id.desc())
        .all()
    )
    out = {}

    def llenar_mapa(solo_no_canceladas):
        for v in ventas:
            if v.lote_id in out:
                continue
            if solo_no_canceladas and not _estado_venta_con_propietario_vigente(v.estado):
                continue
            nombre = _nombre_cliente_venta(v.cliente_id, v.cliente)
            if not nombre:
                continue
            out[v.lote_id] = {
                'ultimo_propietario': nombre,
                'propietario_cliente_id': v.cliente_id,
                'venta_id': v.id,
            }

    llenar_mapa(solo_no_canceladas=True)
    return out


def _build_prop_map_lotes(lotes):
    if not lotes:
        return {}
    lote_ids = [l.id for l in lotes]
    prop_map = _ultimo_comprador_por_lote_ids(lote_ids)
    _enriquecer_propietario_desde_numero_venta(lotes, prop_map)
    return prop_map


def _lote_dict_con_propietario(lote, prop_map):
    d = lote.to_dict()
    info = prop_map.get(lote.id) or {}
    u = info.get('ultimo_propietario')
    if u is None or (isinstance(u, str) and not str(u).strip()):
        d['ultimo_propietario'] = ''
    else:
        d['ultimo_propietario'] = str(u).strip()
    d['propietario_cliente_id'] = info.get('propietario_cliente_id')
    d['estado'] = _estado_lote_con_finalizacion(lote, info)
    return d


def _parse_date(val):
    """Helper: accept a Python date, ISO date string 'YYYY-MM-DD', or empty/None.
    Returns a `date` or `None`.
    """
    if val is None:
        return None
    if isinstance(val, date):
        return val
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, str):
        s = val.strip()
        if s == "":
            return None
        # try fromisoformat first (accepts YYYY-MM-DD)
        try:
            return datetime.fromisoformat(s).date()
        except Exception:
            pass
        # fallback common format
        for fmt in ("%Y-%m-%d", "%d/%m/%Y"):
            try:
                return datetime.strptime(s, fmt).date()
            except Exception:
                continue
    # couldn't parse -> return None to avoid assigning invalid types
    return None

# ============ FRACCIONES ============

@catalogos_bp.route('/fracciones', methods=['GET'])
@permiso_required('catalogos', 'listar')
def get_fracciones(current_user):
    """GET /api/catalogos/fracciones - Lista todas las fracciones (permiso: catalogos listar)"""
    try:
        fracciones = Fraccion.query.order_by(Fraccion.numero.asc()).all()
        return jsonify([f.to_dict() for f in fracciones]), 200
    except Exception as e:
        logger.exception("GET /fracciones error")
        return jsonify({'error': str(e), 'detail': traceback.format_exc()}), 500

@catalogos_bp.route('/fracciones', methods=['POST'])
@permiso_required('catalogos', 'agregar')
def create_fraccion(current_user):
    """POST /api/catalogos/fracciones - Crea nueva fracción"""
    data = request.get_json()
    numero = data.get('numero')
    nombre = data.get('nombre')

    # Validar campos obligatorios
    errors = {}
    if not numero or (isinstance(numero, str) and not numero.strip()):
        errors['numero'] = 'El número de fracción es obligatorio'
    if not nombre or (isinstance(nombre, str) and not nombre.strip()):
        errors['nombre'] = 'El nombre de fracción es obligatorio'
    
    if errors:
        return jsonify({'errors': errors}), 400

    # If a fraccion with the same numero exists, return error
    if numero is not None:
        existing = Fraccion.query.filter_by(numero=numero).first()
        if existing:
            return jsonify({'errors': {'numero': 'Número de fracción ya existe'}}), 400

    # Otherwise create a new record
    fraccion = Fraccion(
        numero=numero,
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
        comision_administracion_cuotas=data.get('comision_administracion_cuotas'),
        comision_administracion_contado=data.get('comision_administracion_contado'),
        comision_venta=data.get('comision_venta'),
        cuotas_comision=data.get('cuotas_comision'),
        notas=data.get('notas'),
        fecha_resolucion=_parse_date(data.get('fecha_resolucion'))
    )

    try:
        db.session.add(fraccion)
        db.session.commit()
    except IntegrityError as ie:
        db.session.rollback()
        return jsonify({'errors': {'numero': 'Número de fracción ya existe'}}), 400
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'Error al crear fracción', 'detail': str(e)}), 500

    return jsonify(fraccion.to_dict()), 201

@catalogos_bp.route('/fracciones/<int:id>', methods=['GET'])
@permiso_required('catalogos', 'ver')
def get_fraccion(current_user, id):
    """GET /api/catalogos/fracciones/<id> - Obtiene detalles de fracción"""
    fraccion = Fraccion.query.get_or_404(id)
    return jsonify(fraccion.to_dict()), 200

@catalogos_bp.route('/fracciones/<int:id>', methods=['PUT'])
@permiso_required('catalogos', 'editar')
def update_fraccion(current_user, id):
    """PUT /api/catalogos/fracciones/<id> - Actualiza fracción"""
    fraccion = Fraccion.query.get_or_404(id)
    data = request.get_json()
    
    # Validar campos obligatorios
    errors = {}
    numero = data.get('numero', fraccion.numero)
    nombre = data.get('nombre', fraccion.nombre)
    if not numero or (isinstance(numero, str) and not numero.strip()):
        errors['numero'] = 'El número de fracción es obligatorio'
    if not nombre or (isinstance(nombre, str) and not nombre.strip()):
        errors['nombre'] = 'El nombre de fracción es obligatorio'
    
    # Check unique numero if changed
    if numero != fraccion.numero:
        if Fraccion.query.filter_by(numero=numero).first():
            errors['numero'] = 'Número de fracción ya existe'
    
    if errors:
        return jsonify({'errors': errors}), 400
    
    for key, value in data.items():
        if not hasattr(fraccion, key):
            continue
        # Coerce date fields
        if key == 'fecha_resolucion':
            parsed = _parse_date(value)
            if parsed is not None:
                setattr(fraccion, key, parsed)
            else:
                # support clearing the date
                if value in (None, ""):
                    setattr(fraccion, key, None)
        else:
            setattr(fraccion, key, value)
    
    db.session.commit()
    return jsonify(fraccion.to_dict()), 200

@catalogos_bp.route('/fracciones/<int:id>', methods=['DELETE'])
@permiso_required('catalogos', 'eliminar')
def delete_fraccion(current_user, id):
    """DELETE /api/catalogos/fracciones/<id> - Elimina fracción"""
    fraccion = Fraccion.query.get_or_404(id)
    db.session.delete(fraccion)
    db.session.commit()
    return '', 204

# ============ LOTES ============

@catalogos_bp.route('/lotes', methods=['GET'])
@permiso_required('catalogos', 'listar')
def get_lotes(current_user):
    """GET /api/catalogos/lotes - Lista todos los lotes (con titular según venta vigente)."""
    lotes = Lote.query.options(
        joinedload(Lote.manzana).joinedload(Manzana.fraccion)
    ).all()
    prop_map = _build_prop_map_lotes(lotes)
    payload = [_lote_dict_con_propietario(l, prop_map) for l in lotes]
    # Serialización explícita: garantiza claves ultimo_propietario / propietario_cliente_id en el JSON.
    body = json.dumps(payload, ensure_ascii=False, default=str)
    resp = Response(body, status=200, mimetype='application/json; charset=utf-8')
    resp.headers['X-Sga-Catalogos-Lotes'] = '2'
    return resp


@catalogos_bp.route('/lotes', methods=['POST'])
@permiso_required('catalogos', 'agregar')
def create_lote(current_user):
    """POST /api/catalogos/lotes - Crea nuevo lote"""
    data = request.get_json()
    # Expecting payload with: fraccion_id, manzana (numero), numero (lote), cuenta_catastral,
    # precio, estado, frente, fondo, lado_a, lado_b, lado_x, lindero_*, notas/observaciones

    fraccion_id = data.get('fraccion_id')
    manzana_num = data.get('manzana')

    if not fraccion_id or manzana_num is None:
        return jsonify({'error': 'fraccion_id y manzana son requeridos'}), 400

    # Validar que los linderos sean obligatorios
    lindero_norte = data.get('lindero_norte', '').strip() if data.get('lindero_norte') else ''
    lindero_sur = data.get('lindero_sur', '').strip() if data.get('lindero_sur') else ''
    lindero_este = data.get('lindero_este', '').strip() if data.get('lindero_este') else ''
    lindero_oeste = data.get('lindero_oeste', '').strip() if data.get('lindero_oeste') else ''
    
    if not lindero_norte or not lindero_sur or not lindero_este or not lindero_oeste:
        return jsonify({'error': 'Todos los linderos (norte, sur, este, oeste) son obligatorios'}), 400
    
    # Validar que frente y fondo estén presentes
    frente = data.get('frente')
    fondo = data.get('fondo')
    lado_a = data.get('lado_a', 0) or 0
    lado_b = data.get('lado_b', 0) or 0
    
    if not frente or not fondo or frente <= 0 or fondo <= 0:
        return jsonify({'error': 'Frente y Fondo son obligatorios y deben ser mayores a cero'}), 400
    
    # Calcular superficie: promedio de lados opuestos
    if lado_a and lado_b and lado_a > 0 and lado_b > 0:
        altura_promedio = (lado_a + lado_b) / 2
        base_promedio = (frente + fondo) / 2
        superficie = base_promedio * altura_promedio
    else:
        # Fallback: solo frente * fondo si no hay lados A y B
        superficie = frente * fondo

    # Find or create the Manzana for this fraccion
    manzana = Manzana.query.filter_by(fraccion_id=fraccion_id, numero=manzana_num).first()
    if not manzana:
        manzana = Manzana(fraccion_id=fraccion_id, numero=manzana_num)
        db.session.add(manzana)
        db.session.commit()

    # Check for duplicate Lote in this Manzana
    if Lote.query.filter_by(manzana_id=manzana.id, numero=data.get('numero')).first():
        return jsonify({'error': 'Ya existe un lote con este número en la manzana seleccionada'}), 400

    lote = Lote(
        manzana_id=manzana.id,
        numero=data.get('numero'),
        cuenta_catastral=data.get('cuenta_catastral'),
        precio=data.get('precio') or 0,
        estado=data.get('estado', 'Libre'),
        frente=frente,
        fondo=fondo,
        lado_a=data.get('lado_a'),
        lado_b=data.get('lado_b'),
        lado_x=data.get('lado_x'),
        lindero_norte=lindero_norte,
        lindero_sur=lindero_sur,
        lindero_este=lindero_este,
        lindero_oeste=lindero_oeste,
        notas=data.get('notas') or data.get('observaciones')
    )

    db.session.add(lote)
    db.session.commit()

    lote = Lote.query.options(
        joinedload(Lote.manzana).joinedload(Manzana.fraccion)
    ).get(lote.id)
    prop_map = _build_prop_map_lotes([lote])
    return jsonify(_lote_dict_con_propietario(lote, prop_map)), 201


@catalogos_bp.route('/lotes/<int:id>', methods=['GET'])
@permiso_required('catalogos', 'ver')
def get_lote(current_user, id):
    """GET /api/catalogos/lotes/<id> - Obtiene detalle de lote"""
    lote = Lote.query.options(
        joinedload(Lote.manzana).joinedload(Manzana.fraccion)
    ).get_or_404(id)
    prop_map = _build_prop_map_lotes([lote])
    return jsonify(_lote_dict_con_propietario(lote, prop_map)), 200


@catalogos_bp.route('/lotes/<int:id>', methods=['PUT'])
@permiso_required('catalogos', 'editar')
def update_lote(current_user, id):
    """PUT /api/catalogos/lotes/<id> - Actualiza lote"""
    lote = Lote.query.get_or_404(id)
    data = request.get_json()

    # Validar que los linderos sean obligatorios (si se están actualizando)
    if 'lindero_norte' in data or 'lindero_sur' in data or 'lindero_este' in data or 'lindero_oeste' in data:
        lindero_norte = data.get('lindero_norte', lote.lindero_norte or '').strip() if data.get('lindero_norte') is not None else (lote.lindero_norte or '').strip()
        lindero_sur = data.get('lindero_sur', lote.lindero_sur or '').strip() if data.get('lindero_sur') is not None else (lote.lindero_sur or '').strip()
        lindero_este = data.get('lindero_este', lote.lindero_este or '').strip() if data.get('lindero_este') is not None else (lote.lindero_este or '').strip()
        lindero_oeste = data.get('lindero_oeste', lote.lindero_oeste or '').strip() if data.get('lindero_oeste') is not None else (lote.lindero_oeste or '').strip()
        
        if not lindero_norte or not lindero_sur or not lindero_este or not lindero_oeste:
            return jsonify({'error': 'Todos los linderos (norte, sur, este, oeste) son obligatorios'}), 400
    
    # Validar que frente y fondo estén presentes (si se están actualizando)
    if 'frente' in data or 'fondo' in data or 'lado_a' in data or 'lado_b' in data:
        frente = data.get('frente', lote.frente)
        fondo = data.get('fondo', lote.fondo)
        lado_a = data.get('lado_a', lote.lado_a) or 0
        lado_b = data.get('lado_b', lote.lado_b) or 0
        
        if not frente or not fondo or frente <= 0 or fondo <= 0:
            return jsonify({'error': 'Frente y Fondo son obligatorios y deben ser mayores a cero'}), 400
        
        # Calcular superficie: promedio de lados opuestos
        if lado_a and lado_b and lado_a > 0 and lado_b > 0:
            altura_promedio = (lado_a + lado_b) / 2
            base_promedio = (frente + fondo) / 2
            data['superficie'] = base_promedio * altura_promedio
        else:
            # Fallback: solo frente * fondo si no hay lados A y B
            data['superficie'] = frente * fondo

    # Handle manzana/fraccion specially: frontend sends 'fraccion_id' and 'manzana' (numero)
    fraccion_id_val = data.get('fraccion_id', None)
    manzana_num = data.get('manzana', None)

    # Set other simple attributes directly (skip keys we handle separately)
    for key, value in data.items():
        if key in ('fraccion_id', 'manzana'):
            continue
        if hasattr(lote, key):
            try:
                setattr(lote, key, value)
            except Exception:
                # skip invalid assignments
                continue

    # If manzana (numero) was provided, ensure Manzana exists for the (new) fraccion
    if manzana_num is not None:
        # determine which fraccion_id to use: provided or current
        use_fraccion_id = fraccion_id_val if fraccion_id_val is not None else None
        if use_fraccion_id is None:
            # attempt to read current manzana's fraccion
            try:
                use_fraccion_id = lote.manzana.fraccion_id
            except Exception:
                use_fraccion_id = None

        if use_fraccion_id is None:
            return jsonify({'error': 'fraccion_id requerido para asignar manzana'}), 400

        # find or create the Manzana
        manzana = Manzana.query.filter_by(fraccion_id=use_fraccion_id, numero=manzana_num).first()
        if not manzana:
            manzana = Manzana(fraccion_id=use_fraccion_id, numero=manzana_num)
            db.session.add(manzana)
            db.session.commit()

        lote.manzana_id = manzana.id

    # Check for duplicate Lote if numero or manzana changed
    new_numero = data.get('numero', lote.numero)
    new_manzana_id = lote.manzana_id
    
    # Only check if something relevant changed
    if new_numero != lote.numero or manzana_num is not None:
        existing = Lote.query.filter_by(manzana_id=new_manzana_id, numero=new_numero).first()
        if existing and existing.id != lote.id:
            return jsonify({'error': 'Ya existe un lote con este número en la manzana seleccionada'}), 400

    # If only fraccion_id provided (no manzana change), we don't change manzana_id automatically
    # (changing fraccion without specifying manzana could leave lote in inconsistent state).

    nuevo_estado = data.get('estado')
    if nuevo_estado:
        estado_lower = str(nuevo_estado).lower()
        if estado_lower != 'vendido':
            ventas_activas = Venta.query.filter(
                Venta.lote_id == lote.id,
                Venta.estado.in_(['Vendido', 'Activo'])
            ).all()
            for venta in ventas_activas:
                venta.estado = 'Inactiva'
                db.session.add(venta)

    try:
        db.session.commit()
    except IntegrityError as ie:
        db.session.rollback()
        return jsonify({'error': 'Error de integridad en la base de datos', 'detail': str(ie)}), 400
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'Error al actualizar lote', 'detail': str(e)}), 500

    lote = Lote.query.options(
        joinedload(Lote.manzana).joinedload(Manzana.fraccion)
    ).get_or_404(id)
    prop_map = _build_prop_map_lotes([lote])
    return jsonify(_lote_dict_con_propietario(lote, prop_map)), 200


@catalogos_bp.route('/lotes/<int:id>', methods=['DELETE'])
@permiso_required('catalogos', 'eliminar')
def delete_lote(current_user, id):
    """DELETE /api/catalogos/lotes/<id> - Elimina lote"""
    lote = Lote.query.get_or_404(id)
    db.session.delete(lote)
    db.session.commit()
    return '', 204

# ============ CLIENTES ============

@catalogos_bp.route('/clientes', methods=['GET'])
@permiso_required('clientes', 'listar')
def get_clientes(current_user):
    """GET /api/catalogos/clientes - Lista todos los clientes"""
    clientes = Cliente.query.all()
    return jsonify([c.to_dict() for c in clientes]), 200

@catalogos_bp.route('/clientes', methods=['POST'])
@permiso_required('clientes', 'agregar')
def create_cliente(current_user):
    """POST /api/catalogos/clientes - Crea nuevo cliente"""
    data = request.get_json()
    
    # Create client without codigo; codigo will be set to the generated id after commit
    # Normalize fecha_nacimiento if provided
    fecha_nac = _parse_date(data.get('fecha_nacimiento'))

    # Check unique cedula
    cedula = data.get('cedula')
    if cedula:
        if Cliente.query.filter_by(cedula=cedula).first():
            return jsonify({'errors': {'cedula': 'Cédula ya registrada'}}), 400

    # Allow 'pais' to be sent as id or name. If id provided, resolve to name.
    pais_val = data.get('pais')
    pais_name = None
    if pais_val is not None:
        try:
            # numeric id?
            pid = int(pais_val)
            p = Pais.query.get(pid)
            if p:
                pais_name = p.nombre
        except Exception:
            # treat as name
            pais_name = str(pais_val)

    cliente = Cliente(
        # nombre/apellido son NOT NULL en BD: el apellido es opcional, se guarda "" si no se envía.
        nombre=(data.get('nombre') or '').strip(),
        apellido=(data.get('apellido') or '').strip(),
        cedula=_optional_client_str(data.get('cedula')),
        ruc=_optional_client_str(data.get('ruc')),
        fecha_nacimiento=fecha_nac,
        telefono_movil=_optional_client_str(data.get('telefono_movil')),
        pais=pais_name or data.get('pais'),
        estado_civil=_optional_client_str(data.get('estado_civil')),
        sexo=_optional_client_str(data.get('sexo')),
        ciudad=_optional_client_str(data.get('ciudad')),
        titulo=_optional_client_str(data.get('titulo')),
        direccion_particular=_optional_client_str(data.get('direccion_particular')),
        telefono_particular=_optional_client_str(data.get('telefono_particular')),
        direccion_laboral=_optional_client_str(data.get('direccion_laboral')),
        telefono_laboral=_optional_client_str(data.get('telefono_laboral')),
        notas=_optional_client_str(data.get('notas'))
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
@permiso_required('paises', 'listar')
def get_paises(current_user):
    """GET /api/catalogos/paises - Lista todos los paises"""
    paises = Pais.query.order_by(Pais.nombre).all()
    return jsonify([p.to_dict() for p in paises]), 200


@catalogos_bp.route('/paises', methods=['POST'])
@permiso_required('paises', 'agregar')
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
@permiso_required('paises', 'eliminar')
def delete_pais(current_user, id):
    """DELETE /api/catalogos/paises/<id> - Elimina pais"""
    pais = Pais.query.get_or_404(id)
    db.session.delete(pais)
    db.session.commit()
    return '', 204


# ============ INTERESES ============

@catalogos_bp.route('/intereses', methods=['GET'])
@permiso_required('intereses', 'listar')
def get_intereses(current_user):
    """GET /api/catalogos/intereses - Lista todos los intereses"""
    intereses = Interes.query.filter_by(activo=True).order_by(Interes.porcentaje).all()
    return jsonify([i.to_dict() for i in intereses]), 200


@catalogos_bp.route('/intereses', methods=['POST'])
@permiso_required('intereses', 'agregar')
def create_interes(current_user):
    """POST /api/catalogos/intereses - Crea nuevo interes"""
    data = request.get_json()
    porcentaje = data.get('porcentaje')
    if porcentaje is None:
        return jsonify({'error': 'Porcentaje requerido'}), 400

    try:
        porcentaje = float(porcentaje)
    except (ValueError, TypeError):
        return jsonify({'error': 'Porcentaje debe ser un número'}), 400

    # Verificar que no exista ya un interés con el mismo porcentaje
    existe = Interes.query.filter_by(porcentaje=porcentaje, activo=True).first()
    if existe:
        return jsonify({'error': 'Ya existe un interés con este porcentaje'}), 400

    interes = Interes(
        porcentaje=porcentaje,
        descripcion=data.get('descripcion', f'{porcentaje}%'),
        activo=data.get('activo', True)
    )
    db.session.add(interes)
    db.session.commit()
    return jsonify(interes.to_dict()), 201


@catalogos_bp.route('/intereses/<int:id>', methods=['DELETE'])
@permiso_required('intereses', 'eliminar')
def delete_interes(current_user, id):
    """DELETE /api/catalogos/intereses/<id> - Elimina interes"""
    interes = Interes.query.get_or_404(id)
    db.session.delete(interes)
    db.session.commit()
    return '', 204

@catalogos_bp.route('/clientes/<int:id>', methods=['GET'])
@permiso_required('clientes', 'ver')
def get_cliente(current_user, id):
    """GET /api/catalogos/clientes/<id> - Obtiene detalles de cliente"""
    cliente = Cliente.query.get_or_404(id)
    return jsonify(cliente.to_dict()), 200

@catalogos_bp.route('/clientes/<int:id>', methods=['PUT'])
@permiso_required('clientes', 'editar')
def update_cliente(current_user, id):
    """PUT /api/catalogos/clientes/<id> - Actualiza cliente"""
    cliente = Cliente.query.get_or_404(id)
    data = request.get_json()
    
    # Check unique cedula if changed
    if 'cedula' in data:
        new_cedula = data.get('cedula')
        if new_cedula and new_cedula != cliente.cedula:
            if Cliente.query.filter_by(cedula=new_cedula).first():
                return jsonify({'errors': {'cedula': 'Cédula ya registrada'}}), 400
    
    for key, value in data.items():
        if not hasattr(cliente, key):
            continue
        # Coerce date fields to Python date objects for SQLite Date columns
        if key == 'fecha_nacimiento':
            parsed = _parse_date(value)
            if parsed is not None:
                setattr(cliente, key, parsed)
            else:
                # allow clearing the date when payload sends empty string or null
                if value in (None, ""):
                    setattr(cliente, key, None)
                # otherwise skip invalid date values
        elif key == 'pais':
            # Accept either a country id or a name. If id, resolve to Pais.nombre
            pais_val = value
            pais_name = None
            if pais_val is not None:
                try:
                    pid = int(pais_val)
                    p = Pais.query.get(pid)
                    if p:
                        pais_name = p.nombre
                except Exception:
                    pais_name = str(pais_val)
            setattr(cliente, key, pais_name if pais_name is not None else value)
        elif key in OPTIONAL_CLIENT_TEXT_KEYS:
            setattr(cliente, key, _optional_client_str(value))
        elif key in NOT_NULL_CLIENT_TEXT_KEYS:
            # Columnas NOT NULL: nunca null; se guarda "" si llega vacío.
            setattr(cliente, key, (str(value).strip() if value is not None else ''))
        else:
            setattr(cliente, key, value)

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'Error al actualizar cliente', 'detail': str(e)}), 500
    return jsonify(cliente.to_dict()), 200

@catalogos_bp.route('/clientes/<int:id>', methods=['DELETE'])
@permiso_required('clientes', 'eliminar')
def delete_cliente(current_user, id):
    """DELETE /api/catalogos/clientes/<id> - Elimina cliente"""
    cliente = Cliente.query.get_or_404(id)
    db.session.delete(cliente)
    db.session.commit()
    return '', 204

# ============ VENDEDORES ============

@catalogos_bp.route('/vendedores', methods=['GET'])
@permiso_required('vendedores', 'listar')
def get_vendedores(current_user):
    """GET /api/catalogos/vendedores - Lista todos los vendedores"""
    vendedores = Vendedor.query.all()
    return jsonify([v.to_dict() for v in vendedores]), 200

@catalogos_bp.route('/vendedores', methods=['POST'])
@permiso_required('vendedores', 'agregar')
def create_vendedor(current_user):
    """POST /api/catalogos/vendedores - Crea nuevo vendedor"""
    data = request.get_json()
    # Validate unique cedula before inserting to return a field-level error
    cedula = data.get('cedula')
    if cedula:
        existing = Vendedor.query.filter_by(cedula=cedula).first()
        if existing:
            return jsonify({'errors': {'cedula': 'Cédula ya registrada'}}), 400

    # Create vendedor without codigo; codigo will be set to the generated id after commit
    vendedor = Vendedor(
        nombre=data.get('nombre'),
        cedula=cedula,
        direccion=data.get('direccion'),
        telefono=data.get('telefono'),
        iniciales=ensure_unique_initials(Vendedor, data.get('iniciales')),
        activo=data.get('activo', True)
    )

    try:
        db.session.add(vendedor)
        db.session.commit()
    except IntegrityError as ie:
        db.session.rollback()
        # Map common unique constraint failures to field-level errors
        msg = str(ie.orig) if hasattr(ie, 'orig') else str(ie)
        if 'cedula' in msg.lower():
            return jsonify({'errors': {'cedula': 'Cédula ya registrada'}}), 400
        return jsonify({'error': 'Error de integridad en la base de datos', 'detail': msg}), 400
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'Error al crear vendedor', 'detail': str(e)}), 500

    # Set codigo to generated id (string)
    try:
        vendedor.codigo = str(vendedor.id)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        # unlikely but map to a friendly error
        return jsonify({'error': 'Error al asignar código al vendedor'}), 500
    except Exception:
        db.session.rollback()

    return jsonify(vendedor.to_dict()), 201


@catalogos_bp.route('/vendedores/<int:id>', methods=['GET'])
@permiso_required('vendedores', 'ver')
def get_vendedor(current_user, id):
    """GET /api/catalogos/vendedores/<id> - Obtiene detalles de vendedor"""
    vendedor = Vendedor.query.get_or_404(id)
    return jsonify(vendedor.to_dict()), 200

@catalogos_bp.route('/vendedores/<int:id>', methods=['PUT'])
@permiso_required('vendedores', 'editar')
def update_vendedor(current_user, id):
    """PUT /api/catalogos/vendedores/<id> - Actualiza vendedor"""
    vendedor = Vendedor.query.get_or_404(id)
    data = request.get_json()

    # Check unique cedula if changed
    if 'cedula' in data:
        new_cedula = data.get('cedula')
        if new_cedula and new_cedula != vendedor.cedula:
            if Vendedor.query.filter_by(cedula=new_cedula).first():
                return jsonify({'errors': {'cedula': 'Cédula ya registrada'}}), 400

    for key, value in data.items():
        if hasattr(vendedor, key):
            if key == 'iniciales':
                value = ensure_unique_initials(Vendedor, value, exclude_id=id)
            setattr(vendedor, key, value)

    db.session.commit()
    return jsonify(vendedor.to_dict()), 200


@catalogos_bp.route('/vendedores/<int:id>', methods=['DELETE'])
@permiso_required('vendedores', 'eliminar')
def delete_vendedor(current_user, id):
    """DELETE /api/catalogos/vendedores/<id> - Elimina vendedor"""
    vendedor = Vendedor.query.get_or_404(id)
    db.session.delete(vendedor)
    db.session.commit()
    return '', 204


# ============ COBRADORES ============

@catalogos_bp.route('/cobradores', methods=['GET'])
@permiso_required('cobradores', 'listar')
def get_cobradores(current_user):
    """GET /api/catalogos/cobradores - Lista todos los cobradores"""
    cobradores = Cobrador.query.all()
    return jsonify([c.to_dict() for c in cobradores]), 200

@catalogos_bp.route('/cobradores', methods=['POST'])
@permiso_required('cobradores', 'agregar')
def create_cobrador(current_user):
    """POST /api/catalogos/cobradores - Crea nuevo cobrador"""
    data = request.get_json()
    # Validate unique cedula before inserting to return a field-level error
    cedula = data.get('cedula')
    if cedula:
        existing = Cobrador.query.filter_by(cedula=cedula).first()
        if existing:
            return jsonify({'errors': {'cedula': 'Cédula ya registrada'}}), 400

    # Create cobrador without codigo; codigo will be set to the generated id after commit
    cobrador = Cobrador(
        nombre=data.get('nombre'),
        cedula=cedula,
        direccion=data.get('direccion'),
        telefono=data.get('telefono'),

        iniciales=ensure_unique_initials(Cobrador, data.get('iniciales')),
        activo=data.get('activo', True)
    )

    try:
        db.session.add(cobrador)
        db.session.commit()
    except IntegrityError as ie:
        db.session.rollback()
        # Map common unique constraint failures to field-level errors
        msg = str(ie.orig) if hasattr(ie, 'orig') else str(ie)
        if 'cedula' in msg.lower():
            return jsonify({'errors': {'cedula': 'Cédula ya registrada'}}), 400
        return jsonify({'error': 'Error de integridad en la base de datos', 'detail': msg}), 400
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'Error al crear cobrador', 'detail': str(e)}), 500

    # Set codigo to generated id (string)
    try:
        cobrador.codigo = str(cobrador.id)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        # unlikely but map to a friendly error
        return jsonify({'error': 'Error al asignar código al cobrador'}), 500
    except Exception:
        db.session.rollback()

    return jsonify(cobrador.to_dict()), 201


@catalogos_bp.route('/cobradores/<int:id>', methods=['GET'])
@permiso_required('cobradores', 'ver')
def get_cobrador(current_user, id):
    """GET /api/catalogos/cobradores/<id> - Obtiene detalles de cobrador"""
    cobrador = Cobrador.query.get_or_404(id)
    return jsonify(cobrador.to_dict()), 200

@catalogos_bp.route('/cobradores/<int:id>', methods=['PUT'])
@permiso_required('cobradores', 'editar')
def update_cobrador(current_user, id):
    """PUT /api/catalogos/cobradores/<id> - Actualiza cobrador"""
    cobrador = Cobrador.query.get_or_404(id)
    data = request.get_json()

    # Check unique cedula if changed
    if 'cedula' in data:
        new_cedula = data.get('cedula')
        if new_cedula and new_cedula != cobrador.cedula:
            if Cobrador.query.filter_by(cedula=new_cedula).first():
                return jsonify({'errors': {'cedula': 'Cédula ya registrada'}}), 400

    for key, value in data.items():
        if hasattr(cobrador, key):
            if key == 'iniciales':
                value = ensure_unique_initials(Cobrador, value, exclude_id=id)
            setattr(cobrador, key, value)

    db.session.commit()
    return jsonify(cobrador.to_dict()), 200


@catalogos_bp.route('/cobradores/<int:id>', methods=['DELETE'])
@permiso_required('cobradores', 'eliminar')
def delete_cobrador(current_user, id):
    """DELETE /api/catalogos/cobradores/<id> - Elimina cobrador"""
    cobrador = Cobrador.query.get_or_404(id)
    db.session.delete(cobrador)
    db.session.commit()
    return '', 204


@catalogos_bp.route('/tipos-comision/<int:id>', methods=['GET'])
@permiso_required('tipos-comision', 'ver')
def get_tipo_comision(current_user, id):
    """GET /api/catalogos/tipos-comision/<id> - Obtiene detalle de tipo de comisión"""
    tipo = TipoComision.query.get_or_404(id)
    return jsonify(tipo.to_dict()), 200


@catalogos_bp.route('/tipos-comision', methods=['GET'])
@permiso_required('tipos-comision', 'listar')
def get_tipos_comision(current_user):
    """GET /api/catalogos/tipos-comision - Lista todos los tipos de comisión"""
    tipos = TipoComision.query.order_by(TipoComision.id.desc()).all()
    return jsonify([t.to_dict() for t in tipos]), 200


@catalogos_bp.route('/tipos-comision', methods=['POST'])
@permiso_required('tipos-comision', 'agregar')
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

    # Check unique codigo
    if provided_codigo:
        if TipoComision.query.filter_by(codigo=provided_codigo).first():
            errors['codigo'] = 'Código de comisión ya existe'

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

    # cuotas: string con formato "1-2-3" o "1,2,3" o vacío
    # Ya no intentamos convertir a entero, se guarda como string
    if cuotas is None or cuotas == '':
        cuotas_val = None
    else:
        # Guardar como string, el formato puede ser "1-2-3" para cuotas individuales
        cuotas_val = str(cuotas).strip()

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
@permiso_required('tipos-comision', 'editar')
def update_tipo_comision(current_user, id):
    """PUT /api/catalogos/tipos-comision/<id> - Actualiza tipo de comisión"""
    tipo = TipoComision.query.get_or_404(id)
    data = request.get_json() or {}

    errors = {}

    # porcentaje: coerce to float if provided
    if 'porcentaje' in data:
        pct = data.get('porcentaje')
        try:
            pct_val = float(pct) if pct not in (None, "") else 0.0
        except Exception:
            errors['porcentaje'] = 'Porcentaje debe ser un número'
    else:
        pct_val = tipo.porcentaje

    # cuotas: string con formato "1-2-3" o "1,2,3"
    if 'cuotas' in data:
        c = data.get('cuotas')
        if c in (None, ""):
            cuotas_val = None
        else:
            # Guardar como string, el formato puede ser "1-2-3" para cuotas individuales
            cuotas_val = str(c).strip()
    else:
        cuotas_val = tipo.cuotas

    # fecha_desde: coerce/validate using _parse_date
    if 'fecha_desde' in data:
        fd_raw = data.get('fecha_desde')
        parsed_fd = _parse_date(fd_raw)
        if parsed_fd is None and fd_raw not in (None, ""):
            errors['fecha_desde'] = "fecha_desde debe tener formato 'YYYY-MM-DD'"
    else:
        parsed_fd = tipo.fecha_desde

    # vigente: boolean
    if 'vigente' in data:
        vigente_val = bool(data.get('vigente'))
    else:
        vigente_val = tipo.vigente

    # descripcion: if provided
    if 'descripcion' in data:
        descripcion_val = data.get('descripcion')
    else:
        descripcion_val = tipo.descripcion

    # If validation errors, return them
    if errors:
        return jsonify({'errors': errors}), 400

    # Apply validated/coerced values
    try:
        tipo.descripcion = descripcion_val
        tipo.porcentaje = pct_val
        tipo.cuotas = cuotas_val
        tipo.vigente = vigente_val
        tipo.fecha_desde = parsed_fd

        # Note: do not overwrite 'codigo' by default
        db.session.commit()
        return jsonify(tipo.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': 'Error al actualizar TipoComision', 'detail': str(e)}), 500

@catalogos_bp.route('/tipos-comision/<int:id>', methods=['DELETE'])
@permiso_required('tipos-comision', 'eliminar')
def delete_tipo_comision(current_user, id):
    """DELETE /api/catalogos/tipos-comision/<id> - Elimina tipo de comisión"""
    tipo = TipoComision.query.get_or_404(id)
    db.session.delete(tipo)
    db.session.commit()
    return '', 204

# ============ USUARIOS ============

@catalogos_bp.route('/usuarios', methods=['GET'])
@permiso_required('usuarios', 'listar')
def get_usuarios(current_user):
    """GET /api/catalogos/usuarios - Lista todos los usuarios"""
    usuarios = Usuario.query.all()
    return jsonify([u.to_dict() for u in usuarios]), 200


@catalogos_bp.route('/usuarios/<int:id>', methods=['GET'])
@permiso_required('usuarios', 'ver')
def get_usuario(current_user, id):
    """GET /api/catalogos/usuarios/<id> - Obtiene detalle de usuario"""
    usuario = Usuario.query.get_or_404(id)
    return jsonify(usuario.to_dict()), 200

@catalogos_bp.route('/usuarios', methods=['POST'])
@permiso_required('usuarios', 'agregar')
def create_usuario(current_user):
    """POST /api/catalogos/usuarios - Crea nuevo usuario"""
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({'errors': {'general': 'No se recibieron datos'}}), 400
        
        # Obtener password del data
        password = data.get('password')
        
        # Validar que el password no esté vacío
        if not password or (isinstance(password, str) and not password.strip()):
            return jsonify({'errors': {'password': 'La contraseña es obligatoria'}}), 400
        
        # Validar longitud mínima de contraseña
        if len(password.strip()) < 6:
            return jsonify({'errors': {'password': 'La contraseña debe tener al menos 6 caracteres'}}), 400
        
        # Validar que el usuario no esté vacío
        usuario_input = data.get('usuario')
        if not usuario_input or not usuario_input.strip():
            return jsonify({'errors': {'usuario': 'El nombre de usuario es obligatorio'}}), 400
        
        # Check unique usuario
        if Usuario.query.filter_by(usuario=usuario_input.strip()).first():
            return jsonify({'errors': {'usuario': 'El nombre de usuario ya está en uso'}}), 400
        
        # Validar nombre obligatorio
        nombre = data.get('nombre')
        if not nombre or not nombre.strip():
            return jsonify({'errors': {'nombre': 'El nombre es obligatorio'}}), 400
        
        # Validar cedula obligatoria
        cedula = data.get('cedula')
        if not cedula or (isinstance(cedula, str) and not cedula.strip()):
            return jsonify({'errors': {'cedula': 'La cédula es obligatoria'}}), 400
        
        cedula = cedula.strip() if isinstance(cedula, str) else str(cedula).strip()
        
        # Check unique cedula
        if Usuario.query.filter_by(cedula=cedula).first():
            return jsonify({'errors': {'cedula': 'Cédula ya registrada'}}), 400

        # Crear el usuario
        usuario = Usuario(
            usuario=usuario_input.strip(),
            nombre=data.get('nombre', '').strip() if data.get('nombre') else '',
            cedula=cedula,
            iniciales=ensure_unique_initials(Usuario, data.get('iniciales')),
            nivel_acceso=data.get('nivel_acceso', 4),
            activo=data.get('activo', True)
        )
        usuario.set_password(password.strip())
        
        db.session.add(usuario)
        db.session.commit()
        
        print(f"[CREATE_USUARIO] Usuario '{usuario.usuario}' (ID: {usuario.id}) creado exitosamente")
        return jsonify(usuario.to_dict()), 201
    except IntegrityError as e:
        db.session.rollback()
        logging.error(f"[CREATE_USUARIO] Error de integridad: {e}", exc_info=True)
        return jsonify({'error': 'Error de integridad al crear usuario', 'detail': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        logging.error(f"[CREATE_USUARIO] Error inesperado: {e}", exc_info=True)
        print(f"[CREATE_USUARIO] Error al crear usuario: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': 'Error al crear usuario', 'detail': str(e)}), 500

@catalogos_bp.route('/usuarios/<int:id>', methods=['PUT'])
@token_required
def update_usuario(current_user, id):
    """PUT /api/catalogos/usuarios/<id> - Actualiza usuario"""
    usuario = Usuario.query.get_or_404(id)
    data = request.get_json()
    errors = {}

    # Verificar si se está intentando cambiar la contraseña
    password_to_update = None
    if 'password' in data:
        password = data.get('password')
        if password and isinstance(password, str) and password.strip():
            # Solo administradores pueden cambiar contraseñas
            if current_user.nivel_acceso != 1:
                return jsonify({'error': 'Solo administradores pueden cambiar contraseñas'}), 403
            
            password_trimmed = password.strip()
            if len(password_trimmed) < 6:
                errors['password'] = 'La contraseña debe tener al menos 6 caracteres'
            else:
                # Guardar la contraseña para actualizarla después de validar todo
                password_to_update = password_trimmed

    # Validar nombre obligatorio
    if 'nombre' in data:
        nombre = data.get('nombre')
        if not nombre or (isinstance(nombre, str) and not nombre.strip()):
            errors['nombre'] = 'El nombre es obligatorio'

    # Validar cedula obligatoria y única
    if 'cedula' in data:
        new_cedula = data.get('cedula')
        # Verificar que no esté vacía
        if not new_cedula or (isinstance(new_cedula, str) and not new_cedula.strip()):
            errors['cedula'] = 'La cédula es obligatoria'
        else:
            new_cedula = new_cedula.strip() if isinstance(new_cedula, str) else str(new_cedula).strip()
            # Verificar unicidad si cambió
            if new_cedula != usuario.cedula:
                if Usuario.query.filter_by(cedula=new_cedula).first():
                    errors['cedula'] = 'Cédula ya registrada por otro usuario'

    # usuario (login) should not be changed via update — reject attempts explicitly
    if 'usuario' in data:
        if data.get('usuario') != usuario.usuario:
            errors['usuario'] = 'No está permitido modificar el nombre de usuario'

    # nivel_acceso: must be an integer between 1 and 4
    if 'nivel_acceso' in data:
        try:
            na = int(data.get('nivel_acceso'))
            if na < 1 or na > 4:
                errors['nivel_acceso'] = 'Nivel de acceso inválido (1-4)'
        except Exception:
            errors['nivel_acceso'] = 'Nivel de acceso debe ser un número entero'

    # iniciales: optional string, max length 3


    # activo: coerce to boolean if provided
    if 'activo' in data:
        # no validation error expected; will coerce below
        pass

    if errors:
        return jsonify({'errors': errors}), 400

    try:
        # apply password last (will hash) - solo si se proporcionó y pasó validación
        if password_to_update:
            logger.info(f"[UPDATE_USUARIO] Actualizando contraseña para usuario ID {id} ({usuario.usuario})")
            try:
                usuario.set_password(password_to_update)
                logger.info(f"[UPDATE_USUARIO] Contraseña actualizada exitosamente")
            except Exception as pwd_error:
                logger.error(f"[UPDATE_USUARIO] Error al hashear contraseña: {pwd_error}")
                logger.error(traceback.format_exc())
                return jsonify({'error': 'Error al procesar la contraseña', 'detail': str(pwd_error)}), 500

        for key, value in data.items():
            if key == 'password' or key == 'usuario':
                # skip password handled above and skip username changes
                continue
            if hasattr(usuario, key):
                try:
                    if key == 'nivel_acceso':
                        setattr(usuario, key, int(value))
                    elif key == 'activo':
                        setattr(usuario, key, bool(value))
                    elif key == 'iniciales':
                        setattr(usuario, key, ensure_unique_initials(Usuario, value, exclude_id=id))
                    elif key == 'cedula':
                        # Limpiar y asignar cédula (ya validamos que no esté vacía)
                        cedula_clean = value.strip() if isinstance(value, str) else str(value).strip()
                        setattr(usuario, key, cedula_clean)
                    else:
                        setattr(usuario, key, value)
                except Exception as attr_error:
                    logger.warning(f"[UPDATE_USUARIO] Error al asignar {key}={value}: {attr_error}")
                    # skip invalid assignments
                    continue

        db.session.commit()
        return jsonify(usuario.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        logger.error(f"[UPDATE_USUARIO] Error general: {e}")
        logger.error(traceback.format_exc())
        return jsonify({'error': 'Error al actualizar usuario', 'detail': str(e)}), 500

@catalogos_bp.route('/usuarios/<int:id>', methods=['DELETE'])
@permiso_required('usuarios', 'eliminar')
def delete_usuario(current_user, id):
    """DELETE /api/catalogos/usuarios/<id> - Elimina usuario"""
    usuario = Usuario.query.get_or_404(id)
    
    # Verificar referencias antes de eliminar
    referencias = []
    
    # Verificar CierreCaja (usuario_id es NOT NULL)
    cierres = CierreCaja.query.filter_by(usuario_id=id).count()
    if cierres > 0:
        referencias.append(f"{cierres} cierre(s) de caja")
    
    # Verificar Cobranza (cobrador_id o usuario_anula_id)
    cobranzas_cobrador = Cobranza.query.filter_by(cobrador_id=id).count()
    cobranzas_anula = Cobranza.query.filter_by(usuario_anula_id=id).count()
    if cobranzas_cobrador > 0:
        referencias.append(f"{cobranzas_cobrador} cobranza(s) como cobrador")
    if cobranzas_anula > 0:
        referencias.append(f"{cobranzas_anula} cobranza(s) como usuario que anuló")
    
    # Verificar Venta (usuario_registra_id)
    ventas_registra = Venta.query.filter_by(usuario_registra_id=id).count()
    if ventas_registra > 0:
        referencias.append(f"{ventas_registra} venta(s) registrada(s)")
    
    # Verificar HistorialVenta (usuario_cambio_id está en HistorialVenta, no en Venta)
    from models import HistorialVenta
    historial_cambio = HistorialVenta.query.filter_by(usuario_cambio_id=id).count()
    if historial_cambio > 0:
        referencias.append(f"{historial_cambio} cambio(s) de venta(s)")
    
    # Si hay referencias, no se puede eliminar
    if referencias:
        mensaje = f"No se puede eliminar el usuario porque tiene referencias en: {', '.join(referencias)}"
        return jsonify({'error': mensaje}), 400
    
    # Si no hay referencias, proceder con la eliminación
    try:
        usuario_nombre = usuario.nombre or usuario.usuario
        db.session.delete(usuario)
        db.session.commit()
        print(f"[DELETE_USUARIO] Usuario '{usuario_nombre}' (ID: {id}) eliminado exitosamente")
        return jsonify({'message': 'Usuario eliminado correctamente'}), 200
    except IntegrityError as e:
        db.session.rollback()
        print(f"[DELETE_USUARIO] Error de integridad al eliminar usuario ID {id}: {str(e)}")
        return jsonify({'error': 'Error de integridad al eliminar usuario', 'detail': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        print(f"[DELETE_USUARIO] Error al eliminar usuario ID {id}: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': 'Error al eliminar usuario', 'detail': str(e)}), 500
