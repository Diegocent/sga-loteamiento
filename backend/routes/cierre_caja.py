from flask import Blueprint, request, jsonify
from models import db, CierreCaja, Cobranza, Usuario, Cuota, Venta
from auth import token_required
from utils.permisos import permiso_required
from datetime import datetime, date
from sqlalchemy.orm import joinedload

cierre_caja_bp = Blueprint('cierre_caja', __name__, url_prefix='/api/cierre-caja')

def _query_cobranzas_pendientes_cierre():
    return (Cobranza.query
            .filter(
                Cobranza.cierre_caja_id.is_(None),
                db.or_(Cobranza.anulado.is_(False), Cobranza.anulado.is_(None))
            )
            .order_by(Cobranza.fecha_cobro.asc(), Cobranza.fecha_creacion.asc()))

@cierre_caja_bp.route('', methods=['POST'])
@permiso_required('cierre-caja', 'agregar')
def crear_cierre_caja(current_user):
    """POST /api/cierre-caja - Ejecuta cierre de caja"""
    data = request.get_json() or {}
    
    # Obtener TODAS las cobranzas pendientes sin cierre (no solo las de hoy)
    # Esto permite cerrar cobranzas de días anteriores que no fueron cerradas
    cobranzas = _query_cobranzas_pendientes_cierre().all()
    
    # Validar que haya cobranzas para cerrar
    if not cobranzas or len(cobranzas) == 0:
        return jsonify({'error': 'No hay cobranzas pendientes para cerrar'}), 400
    
    total_cobranzas = sum(c.total_cobrado or 0 for c in cobranzas)
    total_iva = sum(c.iva_cobrado or 0 for c in cobranzas)
    total_intereses = sum(c.interes_cobrado or 0 for c in cobranzas)
    
    # Calcular el siguiente número de planilla
    ultimo_cierre = CierreCaja.query.filter(CierreCaja.numero_planilla.isnot(None)).order_by(CierreCaja.numero_planilla.desc()).first()
    siguiente_numero = (ultimo_cierre.numero_planilla + 1) if ultimo_cierre and ultimo_cierre.numero_planilla is not None else 1
    
    cierre = CierreCaja(
        fecha_cierre=datetime.utcnow(),
        usuario_id=current_user.id,
        numero_planilla=siguiente_numero,
        total_cobranzas=total_cobranzas,
        total_iva=total_iva,
        total_intereses=total_intereses,
        cantidad_recibos=len(cobranzas),
        observaciones=data.get('observaciones')
    )
    
    try:
        db.session.add(cierre)
        db.session.flush()
        
        # Asignar cierre a cobranzas
        for cobranza in cobranzas:
            cobranza.cierre_caja_id = cierre.id
        
        db.session.commit()
        
        # Refrescar el objeto para obtener el ID generado
        db.session.refresh(cierre)
        
        return jsonify({
            'mensaje': 'Cierre de caja realizado',
            'cierre': cierre.to_dict()
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Error al crear el cierre de caja: {str(e)}'}), 500

@cierre_caja_bp.route('/ultimo', methods=['GET'])
@permiso_required('cierre-caja', 'listar')
def get_ultimo_cierre(current_user):
    """GET /api/cierre-caja/ultimo - Obtiene último cierre realizado"""
    cierre = CierreCaja.query.order_by(CierreCaja.fecha_cierre.desc()).first()
    
    if not cierre:
        return jsonify({'error': 'No hay cierres registrados'}), 404
    
    return jsonify(cierre.to_dict()), 200

@cierre_caja_bp.route('/planilla/<int:numero_planilla>', methods=['GET'])
@permiso_required('cierre-caja', 'ver')
def get_planilla(current_user, numero_planilla):
    """GET /api/cierre-caja/planilla/<numero_planilla> - Obtiene planilla para imprimir"""
    try:
        from models import Lote, Manzana, Fraccion
        
        cierre = CierreCaja.query.filter_by(numero_planilla=numero_planilla).first()
        
        if not cierre:
            return jsonify({'error': 'Planilla no encontrada'}), 404
        
        # Obtener cobranzas con relaciones cargadas
        cobranzas = (Cobranza.query
                     .options(joinedload(Cobranza.cuota).joinedload(Cuota.venta).joinedload(Venta.cliente))
                     .filter(
                         Cobranza.cierre_caja_id == cierre.id,
                         db.or_(Cobranza.anulado.is_(False), Cobranza.anulado.is_(None))
                     )
                     .all())
        
        # Enriquecer datos de cobranzas con información de cliente y venta
        cobranzas_data = []
        for cob in cobranzas:
            try:
                data = cob.to_dict()
                
                if cob.cuota and cob.cuota.venta:
                    venta = cob.cuota.venta
                    data['venta_id'] = venta.id
                    data['numero_venta'] = venta.numero_venta if hasattr(venta, 'numero_venta') else None
                    
                    if venta.cliente:
                        cliente = venta.cliente
                        data['cliente_nombre'] = f"{cliente.nombre or ''} {cliente.apellido or ''}".strip()
                        data['cliente_id'] = cliente.id
                    
                    if cob.cuota:
                        data['cuota_numero'] = cob.cuota.numero_cuota if hasattr(cob.cuota, 'numero_cuota') else None
                    
                    # Agregar información de ubicación
                    if hasattr(venta, 'lote') and venta.lote:
                        lote = venta.lote
                        data['lote_numero'] = lote.numero if hasattr(lote, 'numero') else None
                        
                        if hasattr(lote, 'manzana') and lote.manzana:
                            manzana = lote.manzana
                            data['manzana_numero'] = manzana.numero if hasattr(manzana, 'numero') else None
                            
                            if hasattr(manzana, 'fraccion') and manzana.fraccion:
                                fraccion = manzana.fraccion
                                data['fraccion_numero'] = fraccion.numero if hasattr(fraccion, 'numero') else None
                                data['fraccion_nombre'] = fraccion.nombre if hasattr(fraccion, 'nombre') else None
                
                cobranzas_data.append(data)
            except Exception as e:
                # Si hay error al procesar una cobranza, agregarla con datos básicos
                data = cob.to_dict()
                cobranzas_data.append(data)
        
        return jsonify({
            'cierre': cierre.to_dict(),
            'cobranzas': cobranzas_data
        }), 200
    except Exception as e:
        import traceback
        error_trace = traceback.format_exc()
        print(f"Error en get_planilla: {str(e)}")
        print(error_trace)
        return jsonify({'error': f'Error al obtener la planilla: {str(e)}'}), 500

@cierre_caja_bp.route('/pendientes', methods=['GET'])
@permiso_required('cierre-caja', 'listar')
def get_pendientes(current_user):
    """GET /api/cierre-caja/pendientes - Cobranzas sin asignar a un cierre"""
    cobranzas = _query_cobranzas_pendientes_cierre().all()
    total_cobrado = sum(c.total_cobrado or 0 for c in cobranzas)
    total_iva = sum(c.iva_cobrado or 0 for c in cobranzas)
    total_intereses = sum(c.interes_cobrado or 0 for c in cobranzas)

    return jsonify({
        'cantidad': len(cobranzas),
        'total_cobrado': total_cobrado,
        'total_iva': total_iva,
        'total_intereses': total_intereses,
        'cobranzas': [c.to_dict() for c in cobranzas]
    }), 200

@cierre_caja_bp.route('', methods=['GET'])
@permiso_required('cierre-caja', 'listar')
def get_cierres(current_user):
    """GET /api/cierre-caja - Lista todos los cierres de caja"""
    cierres = CierreCaja.query.order_by(CierreCaja.fecha_cierre.desc()).all()
    return jsonify([c.to_dict() for c in cierres]), 200
