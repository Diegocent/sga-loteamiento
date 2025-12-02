from flask import Blueprint, request, jsonify
from models import db, CierreCaja, Cobranza, Usuario
from auth import token_required, admin_required
from datetime import datetime, date

cierre_caja_bp = Blueprint('cierre_caja', __name__, url_prefix='/api/cierre-caja')

@cierre_caja_bp.route('', methods=['POST'])
@admin_required
def crear_cierre_caja(current_user):
    """POST /api/cierre-caja - Ejecuta cierre de caja (solo admin)"""
    data = request.get_json()
    
    # Obtener cobranzas del día sin cierre
    hoy = date.today()
    cobranzas = Cobranza.query.filter(
        Cobranza.fecha_cobro == hoy,
        Cobranza.cierre_caja_id == None
    ).all()
    
    total_cobranzas = sum(c.total_cobrado for c in cobranzas)
    total_iva = sum(c.iva_cobrado for c in cobranzas)
    total_interes = sum(c.interes_cobrado for c in cobranzas)
    
    cierre = CierreCaja(
        fecha_cierre=datetime.utcnow(),
        usuario_id=current_user.id,
        total_cobranzas=total_cobranzas,
        total_iva=total_iva,
        total_interes=total_interes,
        cantidad_recibos=len(cobranzas),
        observaciones=data.get('observaciones')
    )
    
    db.session.add(cierre)
    db.session.flush()
    
    # Asignar cierre a cobranzas
    for cobranza in cobranzas:
        cobranza.cierre_caja_id = cierre.id
    
    db.session.commit()
    
    return jsonify({
        'mensaje': 'Cierre de caja realizado',
        'cierre': cierre.to_dict()
    }), 201

@cierre_caja_bp.route('/ultimo', methods=['GET'])
@token_required
def get_ultimo_cierre(current_user):
    """GET /api/cierre-caja/ultimo - Obtiene último cierre realizado"""
    cierre = CierreCaja.query.order_by(CierreCaja.fecha_cierre.desc()).first()
    
    if not cierre:
        return jsonify({'error': 'No hay cierres registrados'}), 404
    
    return jsonify(cierre.to_dict()), 200

@cierre_caja_bp.route('/planilla/<int:numero_planilla>', methods=['GET'])
@admin_required
def get_planilla(current_user, numero_planilla):
    """GET /api/cierre-caja/planilla/<numero_planilla> - Obtiene planilla para imprimir"""
    cierre = CierreCaja.query.filter_by(numero_planilla=numero_planilla).first()
    
    if not cierre:
        return jsonify({'error': 'Planilla no encontrada'}), 404
    
    cobranzas = Cobranza.query.filter_by(cierre_caja_id=cierre.id).all()
    
    return jsonify({
        'cierre': cierre.to_dict(),
        'cobranzas': [c.to_dict() for c in cobranzas]
    }), 200

@cierre_caja_bp.route('/pendientes', methods=['GET'])
@admin_required
def get_pendientes(current_user):
    """GET /api/cierre-caja/pendientes - Cobranzas sin asignar a un cierre"""
    cobranzas = Cobranza.query.filter(Cobranza.cierre_caja_id == None).order_by(Cobranza.fecha_cobro.asc()).all()
    total_cobrado = sum(c.total_cobrado or 0 for c in cobranzas)
    total_iva = sum(c.iva_cobrado or 0 for c in cobranzas)
    total_interes = sum(c.interes_cobrado or 0 for c in cobranzas)

    return jsonify({
        'cantidad': len(cobranzas),
        'total_cobrado': total_cobrado,
        'total_iva': total_iva,
        'total_interes': total_interes,
        'cobranzas': [c.to_dict() for c in cobranzas]
    }), 200

@cierre_caja_bp.route('', methods=['GET'])
@admin_required
def get_cierres(current_user):
    """GET /api/cierre-caja - Lista todos los cierres de caja"""
    cierres = CierreCaja.query.order_by(CierreCaja.fecha_cierre.desc()).all()
    return jsonify([c.to_dict() for c in cierres]), 200
