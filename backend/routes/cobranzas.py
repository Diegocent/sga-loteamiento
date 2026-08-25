from flask import Blueprint, request, jsonify
from models import db, Cobranza, Cuota, Venta, Cliente, CierreCaja, ConfiguracionSistema, Lote, Manzana
from auth import token_required
from utils.permisos import permiso_required
from utils.iva_cuotas import (
    iva_linea_70_30,
    iva_linea_70_30_int_guaranies,
    iva_interes_moratorio,
    normalizar_capital_iva_subtotal,
)
from utils.mora import meses_atraso_calendario
from datetime import datetime, date
from sqlalchemy import func
from sqlalchemy.orm import joinedload
from sqlalchemy.exc import IntegrityError
import logging
import json
import re

_SUFIJO_CONCEPTO_COBRO = "Propiedad del Sr. Antonio Mendieta"


def _asegurar_sufijo_concepto_cobro(concepto):
    """Texto estándar al final del concepto (impreso y guardado). Idempotente."""
    if concepto is None:
        return None
    t = str(concepto).strip()
    if not t:
        return t
    if t.endswith(_SUFIJO_CONCEPTO_COBRO):
        return t
    return f"{t} — {_SUFIJO_CONCEPTO_COBRO}"

def _desglose_iva_monto_linea(monto_total, iva_porcentaje):
    """Igual que el calendario de ventas: 70% exento implícito, 30% gravada con IVA; total = monto."""
    try:
        m = int(round(float(monto_total or 0)))
    except Exception:
        m = 0
    if m <= 0:
        return 0, 0, 0
    try:
        pct = int(round(float(iva_porcentaje) if iva_porcentaje is not None else 5.0))
    except Exception:
        pct = 5
    iva = iva_linea_70_30_int_guaranies(m, pct)
    capital = m - iva
    return capital, iva, m


def _costo_canonico_linea_cuota(venta):
    """
    Costo programado por línea de cuota (fuente de verdad), aplicando la misma fórmula que el plan de pagos:
        base = max(0, precio − descuento − monto_entrega − refuerzo × cantidad_refuerzos)
        costo = round(base / cantidad_cuotas)
    Ignora `cuota.capital`, `cuota.iva` y `cuota.total` para evitar arrastrar valores stale.
    Devuelve 0 si no es posible calcular (precio nulo, sin cuotas, etc.).
    """
    if venta is None:
        return 0.0
    try:
        precio = float(getattr(venta, 'precio', 0) or 0)
        # Compatibilidad: el monto de descuento puede estar en `descuento_monto` o, en datos viejos, en `descuento_porcentaje`.
        descuento = float(
            getattr(venta, 'descuento_monto', None)
            or getattr(venta, 'descuento_porcentaje', 0)
            or 0
        )
        monto_entrega = float(getattr(venta, 'monto_entrega', 0) or 0)
        refuerzo = float(getattr(venta, 'refuerzo', 0) or 0)
        cant_ref = int(getattr(venta, 'cantidad_refuerzos', 0) or 0)
        cant_cuotas = int(getattr(venta, 'cantidad_cuotas', 0) or 0)
    except (TypeError, ValueError):
        return 0.0
    if cant_cuotas <= 0:
        return 0.0
    base = max(0.0, precio - descuento - monto_entrega - (refuerzo * cant_ref))
    return float(round(base / cant_cuotas))


def _costo_linea_cuota_para_calculo(cuota, venta_activa):
    """
    Costo "limpio" de la línea: prefiere el canónico de la venta; si no hay datos suficientes
    cae a `cuota.total` (sin mora) o a `cuota.capital + cuota.iva` como último recurso.
    """
    canon = _costo_canonico_linea_cuota(venta_activa)
    if canon > 0.01:
        return canon
    try:
        tot = float(getattr(cuota, 'total', 0) or 0)
    except (TypeError, ValueError):
        tot = 0.0
    if tot > 0.01:
        return float(round(tot))
    try:
        return float(round(float(cuota.capital or 0) + float(cuota.iva or 0)))
    except (TypeError, ValueError):
        return 0.0


def _meses_atraso_calendario(fecha_cobro, fecha_referencia):
    """Meses calendario de atraso (interés moratorio ACUMULATIVO). Ver utils.mora."""
    return meses_atraso_calendario(fecha_cobro, fecha_referencia)


def _cobra_interes_moratorio_mes_posterior(fecha_cobro, fecha_referencia):
    """
    Interés moratorio solo si la fecha de cobro cae en un mes calendario estrictamente posterior
    al mes de la fecha de referencia (vencimiento / entrega / refuerzo).
    Regla de negocio: pagar dentro del mismo mes calendario que el vencimiento no genera mora
    aunque el día de pago sea posterior al día de vencimiento.
    """
    return _meses_atraso_calendario(fecha_cobro, fecha_referencia) > 0


def _montos_cuota_vigentes_calendario(cuota, venta_activa, fecha_corte):
    """
    Capital/IVA/Interés/Total para la línea según el costo programado de la cuota:
      - Capital base e IVA base derivan SIEMPRE del costo canónico (no de los valores stale en BD).
      - Si el mes de `fecha_corte` es posterior al mes del vencimiento y hay porcentaje de interés:
        se suma interés y, si la venta cobra IVA sobre el interés, se suma `interes / 10` al IVA mostrado.
    """
    iva_pct = int(round(float(getattr(venta_activa, 'iva_porcentaje', None) or 5)))
    costo = _costo_linea_cuota_para_calculo(cuota, venta_activa)
    if costo <= 0:
        return 0.0, 0.0, 0.0, 0.0
    iva_base = float(iva_linea_70_30_int_guaranies(costo, iva_pct))
    capital_base = costo - iva_base
    interes = 0.0
    iva_col = iva_base
    if (
        cuota.fecha_vencimiento
        and venta_activa is not None
        and getattr(venta_activa, 'porcentaje_interes', None) is not None
        and _cobra_interes_moratorio_mes_posterior(fecha_corte, cuota.fecha_vencimiento)
    ):
        pct = float(venta_activa.porcentaje_interes or 0)
        if pct > 0:
            meses = _meses_atraso_calendario(fecha_corte, cuota.fecha_vencimiento)
            interes = costo * (pct / 100) * meses
            if getattr(venta_activa, 'iva_interes', True):
                iva_col = iva_base + float(iva_interes_moratorio(interes))
    total_line = capital_base + iva_col + interes
    return capital_base, iva_col, interes, total_line


def _total_cuota_linea_programada(cuota, venta_activa):
    """Total de la cuota sin mora = costo canónico programado (capital + IVA derivados de él)."""
    return int(round(_costo_linea_cuota_para_calculo(cuota, venta_activa)))


def _normalizar_cuota_a_costo_canonico(cuota, venta_activa, fecha_cobro, exonerar_interes):
    """
    Antes de aplicar un nuevo cobro, sincroniza `cuota.total` y `cuota.saldo` con el costo canónico
    + interés moratorio (cuando aplica). Necesario porque cuotas viejas pueden tener total/saldo stale
    (bug histórico de generación) y eso impide marcar la cuota como Pagada al pagarse el monto correcto.

    No persiste los pagos anteriores: los descuenta del nuevo total para preservar el saldo real.
    """
    if cuota is None or venta_activa is None:
        return
    canon = _costo_canonico_linea_cuota(venta_activa)
    if canon <= 0.01:
        return
    fv = getattr(cuota, 'fecha_vencimiento', None)
    if isinstance(fv, datetime):
        fv = fv.date()
    aplica_mora = (
        (not exonerar_interes)
        and fv is not None
        and fecha_cobro is not None
        and _cobra_interes_moratorio_mes_posterior(fecha_cobro, fv)
    )
    total_canon = canon
    if aplica_mora and getattr(venta_activa, 'porcentaje_interes', None) is not None:
        pct = float(venta_activa.porcentaje_interes or 0)
        if pct > 0:
            meses = _meses_atraso_calendario(fecha_cobro, fv)
            int_mora = canon * (pct / 100) * meses
            iva_int = float(iva_interes_moratorio(int_mora)) if getattr(venta_activa, 'iva_interes', True) else 0.0
            total_canon = canon + int_mora + iva_int
    try:
        venta_id = int(getattr(venta_activa, 'id', 0) or 0)
    except (TypeError, ValueError):
        venta_id = 0
    cobrado_previo = 0.0
    if venta_id:
        try:
            cobrado_previo = float((_cobrado_por_cuota_venta(venta_id) or {}).get(int(cuota.id), 0))
        except Exception:
            cobrado_previo = 0.0
    cuota.total = float(round(total_canon))
    cuota.saldo = max(0.0, float(round(total_canon - cobrado_previo)))


def _linea_cuota_pdf_sin_mora_normalizada(capital, iva, interes, total_line, venta_activa, plan_total=None):
    """
    Sin mora: si hay plan_total (total programado de la cuota), desglosa 70/30 sobre ese monto.
    Si no, subtotal = total − interés − IVA/10 sobre interés; con interés 0, normaliza capital/IVA.
    """
    iva_pct = int(round(float(getattr(venta_activa, 'iva_porcentaje', None) or 5)))
    if plan_total is not None and float(plan_total) > 0.01:
        sub = int(round(float(plan_total)))
        iv_n = float(iva_linea_70_30_int_guaranies(sub, iva_pct))
        cn = float(sub) - iv_n
        return cn, iv_n, 0.0, cn + iv_n
    inter_f = float(interes or 0)
    tot_f = float(total_line or 0)
    if inter_f <= 0.01:
        cap_n, iv_n = normalizar_capital_iva_subtotal(capital, iva, iva_pct)
        cn, inv = float(cap_n), float(iv_n)
        return cn, inv, 0.0, cn + inv
    iv_m = 0.0
    if getattr(venta_activa, 'iva_interes', True):
        iv_m = float(iva_interes_moratorio(inter_f))
    try:
        sub = int(round(tot_f - inter_f - iv_m))
    except Exception:
        sub = 0
    if sub <= 0:
        return 0.0, 0.0, 0.0, 0.0
    iv_n = float(iva_linea_70_30_int_guaranies(sub, iva_pct))
    cn = float(sub) - iv_n
    return cn, iv_n, 0.0, cn + iv_n


def _ext_cuota_pagada_pdf_normalizado(ext, venta_activa, cuota=None):
    if not ext or float(ext.get('interes') or 0) > 0.01:
        return ext
    plan = None
    if cuota is not None:
        try:
            plan = _costo_linea_cuota_para_calculo(cuota, venta_activa)
        except Exception:
            plan = None
    tot = float(ext.get('total') or 0)
    if tot <= 0.01:
        tot = float(ext.get('capital') or 0) + float(ext.get('iva') or 0)
    cn, inv, i0, tt = _linea_cuota_pdf_sin_mora_normalizada(
        float(ext.get('capital') or 0),
        float(ext.get('iva') or 0),
        float(ext.get('interes') or 0),
        tot,
        venta_activa,
        plan_total=float(plan) if plan and plan > 0 else None,
    )
    return {**ext, 'capital': cn, 'iva': inv, 'interes': i0, 'total': tt}


def _cobrado_por_cuota_venta(venta_id):
    """
    Monto aplicado por cuota (no anulado): incluye cobranzas con cuota_id de la venta
    aunque venta_id en Cobranza sea NULL, y reparte registrar-multiple vía desglose_cuotas_json.
    """
    ids_rows = db.session.query(Cuota.id).filter(Cuota.venta_id == venta_id).all()
    cuota_ids_set = {int(r[0]) for r in ids_rows}
    if not cuota_ids_set:
        return {}
    out = {}
    cobs = (
        Cobranza.query.filter(
            Cobranza.anulado == False,
            db.or_(
                Cobranza.venta_id == venta_id,
                Cobranza.cuota_id.in_(cuota_ids_set),
            ),
        )
        .all()
    )
    for cob in cobs:
        dj = (getattr(cob, "desglose_cuotas_json", None) or "").strip()
        if dj:
            try:
                data = json.loads(dj)
                for ln in data.get("lineas") or []:
                    try:
                        qid = int(ln.get("cuota_id") or 0)
                    except (TypeError, ValueError):
                        continue
                    if qid not in cuota_ids_set:
                        continue
                    out[qid] = out.get(qid, 0) + float(ln.get("aplicado_al_saldo") or 0)
                adv = data.get("adelantado")
                if isinstance(adv, dict):
                    try:
                        aqid = int(adv.get("cuota_id") or 0)
                    except (TypeError, ValueError):
                        aqid = 0
                    if aqid in cuota_ids_set:
                        out[aqid] = out.get(aqid, 0) + float(adv.get("monto") or 0)
                continue
            except Exception:
                pass
        if cob.cuota_id is not None:
            qid = int(cob.cuota_id)
            if qid in cuota_ids_set:
                out[qid] = out.get(qid, 0) + float(cob.total_cobrado or 0)
    return out


def _saldo_cuota_tras_recalculo(cuota, total_line, cobrado_en_cuota, costo_canonico=None):
    """
    Saldo a mostrar tras recalcular el total con mora vigente.
    - Sin cobros: saldo = total recalculado.
    - Con cobros, si lo aplicado cubre el costo canónico (sin mora): saldo = 0 (la mora no se acumula
      como deuda residual; se cobra solo en el momento del cobro).
    - Pago parcial sobre costo canónico: saldo = costo_canónico − cobrado.
    - Sin costo canónico disponible: fallback al delta tradicional (compatibilidad).
    """
    new_t = float(total_line)
    cobrado = float(cobrado_en_cuota or 0)
    if cobrado <= 0.01:
        return max(0.0, new_t)
    if costo_canonico and cobrado + 1.0 >= float(costo_canonico):
        return 0.0
    if costo_canonico:
        return max(0.0, float(costo_canonico) - cobrado)
    old_t = float(cuota.total or 0)
    old_s = float(cuota.saldo) if cuota.saldo is not None else old_t
    return max(0.0, old_s + (new_t - old_t))


def _saldo_pendiente_operacion_venta(venta_id):
    """
    Deuda restante alineada al calendario: cuotas pendientes/vencidas + entrega si aún no cobrada
    + refuerzos anuales pendientes + contado si aún no cobrado.
    Llamar después de flush() al registrar entrega/refuerzo/contado
    para que el nuevo cobro ya cuente en la consulta.
    """
    venta = Venta.query.get(venta_id)
    if not venta:
        return None
    total = 0.0

    # Ventas al contado: si no se cobró, el saldo es el precio_neto completo
    forma_pago = (getattr(venta, 'forma_pago', '') or '').strip().lower()
    if forma_pago == 'contado':
        ya_contado = Cobranza.query.filter_by(
            venta_id=venta_id, tipo_cobranza='contado', anulado=False
        ).first() is not None
        if not ya_contado:
            precio_neto = float(getattr(venta, 'precio_neto', 0) or getattr(venta, 'precio', 0) or 0)
            iva_pct = getattr(venta, 'iva_porcentaje', 5) or 5
            _, _, tot = _desglose_iva_monto_linea(precio_neto, iva_pct)
            total += float(tot)
        return round(total, 2)

    cob_map = _cobrado_por_cuota_venta(venta_id)
    fecha_corte = date.today()
    canon_venta = _costo_canonico_linea_cuota(venta)
    for c in Cuota.query.filter_by(venta_id=venta_id).all():
        if c.estado not in ('Pendiente', 'Vencida'):
            continue
        _, _, _, new_t = _montos_cuota_vigentes_calendario(c, venta, fecha_corte)
        total += _saldo_cuota_tras_recalculo(
            c, new_t, cob_map.get(c.id, 0), canon_venta if canon_venta > 0 else None
        )
    monto_entrega = getattr(venta, 'monto_entrega', 0) or 0
    ya_entrega = (
        Cobranza.query.filter_by(venta_id=venta_id, tipo_cobranza='entrega', anulado=False).first()
        is not None
    ) if monto_entrega > 0 else True
    if monto_entrega > 0 and not ya_entrega:
        _, _, tot = _desglose_iva_monto_linea(monto_entrega, getattr(venta, 'iva_porcentaje', 5) or 5)
        total += float(tot)
    n_ref_pag = Cobranza.query.filter_by(
        venta_id=venta_id, tipo_cobranza='refuerzo', anulado=False
    ).count()
    total_ref = int(getattr(venta, 'cantidad_refuerzos', 0) or 0)
    pend_ref = max(0, total_ref - n_ref_pag)
    monto_ref = float(getattr(venta, 'refuerzo', 0) or 0)
    iva_pct = getattr(venta, 'iva_porcentaje', 5) or 5
    for _ in range(pend_ref):
        _, _, tot = _desglose_iva_monto_linea(monto_ref, iva_pct)
        total += float(tot)
    return round(total, 2)

def _resolver_venta_id_desde_cobranza(cobranza):
    """Obtiene venta_id desde la cobranza o, si es cuota, desde la cuota asociada."""
    if not cobranza:
        return None
    vi = _safe_int_venta_id(getattr(cobranza, 'venta_id', None))
    if vi is not None:
        return vi
    cuota = getattr(cobranza, 'cuota', None)
    if cuota is not None:
        return _safe_int_venta_id(getattr(cuota, 'venta_id', None))
    return None


def _parse_date(value, default=None):
    """ISO (YYYY-MM-DD o con T), o dd/mm/aaaa. Cadenas vacías → default o hoy."""
    dfl = default if default is not None else date.today()
    if value is None:
        return dfl
    if isinstance(value, date):
        return value
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, str):
        s = value.strip()
        if not s:
            return dfl
        if len(s) >= 10 and s[4] == "-":
            try:
                return datetime.fromisoformat(s[:10]).date()
            except Exception:
                pass
        m = re.match(r"^(\d{1,2})/(\d{1,2})/(\d{4})$", s)
        if m:
            d_, mo_, y_ = int(m.group(1)), int(m.group(2)), int(m.group(3))
            return date(y_, mo_, d_)
        try:
            return datetime.fromisoformat(s.replace("Z", "+00:00").split("T")[0]).date()
        except Exception:
            pass
    return dfl

def _generar_numero_recibo(prefix="RCP"):
    timestamp = datetime.utcnow().strftime("%Y%m%d%H%M%S%f")
    return f"{prefix}-{timestamp}"

def _obtener_siguiente_numero_factura():
    """Obtiene el siguiente número de factura de la configuración y lo actualiza"""
    try:
        # Obtener configuración actual
        config_factura = ConfiguracionSistema.query.filter_by(clave='numero_factura_actual').first()
        if not config_factura:
            # Si no existe, crear con valor por defecto
            numero_actual = '001-001-0000001'
            config_factura = ConfiguracionSistema(
                clave='numero_factura_actual',
                valor=numero_actual,
                tipo='string',
                descripcion='Número de factura actual'
            )
            db.session.add(config_factura)
            db.session.flush()
        else:
            numero_actual = config_factura.valor
        
        # Extraer el número secuencial (última parte)
        partes = numero_actual.split('-')
        if len(partes) >= 3:
            try:
                numero_secuencial = int(partes[-1])
                
                # Verificar si hay que reiniciar (cambio de año)
                config_reiniciar = ConfiguracionSistema.query.filter_by(clave='reiniciar_anual').first()
                reiniciar_anual = config_reiniciar and config_reiniciar.valor.lower() == 'true'
                
                if reiniciar_anual:
                    config_ultimo_uso = ConfiguracionSistema.query.filter_by(clave='ultimo_uso_factura').first()
                    año_actual = datetime.now().year
                    if config_ultimo_uso and config_ultimo_uso.valor != str(año_actual):
                        # Reiniciar a 1
                        numero_secuencial = 1
                    else:
                        numero_secuencial += 1
                else:
                    numero_secuencial += 1
                
                # Formatear con ceros a la izquierda
                partes[-1] = str(numero_secuencial).zfill(7)
                siguiente_numero = '-'.join(partes)
                
                # Actualizar configuración
                config_factura.valor = siguiente_numero
                if reiniciar_anual:
                    config_ultimo_uso = ConfiguracionSistema.query.filter_by(clave='ultimo_uso_factura').first()
                    if not config_ultimo_uso:
                        config_ultimo_uso = ConfiguracionSistema(
                            clave='ultimo_uso_factura',
                            valor=str(año_actual),
                            tipo='string',
                            descripcion='Año del último uso de factura'
                        )
                        db.session.add(config_ultimo_uso)
                    else:
                        config_ultimo_uso.valor = str(año_actual)
                
                db.session.add(config_factura)
                db.session.flush()
                
                return siguiente_numero
            except Exception as e:
                print(f"Error al generar número de factura: {e}")
                # Fallback: usar timestamp
                return datetime.utcnow().strftime("%Y%m%d%H%M%S%f")
        
        # Fallback si el formato no es el esperado
        return datetime.utcnow().strftime("%Y%m%d%H%M%S%f")
    except Exception as e:
        print(f"Error al obtener número de factura: {e}")
        # Fallback: usar timestamp
        return datetime.utcnow().strftime("%Y%m%d%H%M%S%f")

cobranzas_bp = Blueprint('cobranzas', __name__, url_prefix='/api/cobranzas')


def _safe_int_venta_id(v):
    if v is None:
        return None
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def _enriquecer_cliente_ubicacion_desde_venta(data, venta):
    """Completa cliente_nombre, cliente_id y ubicación (fracción | mz | lote) desde una venta."""
    if not venta:
        return
    # Cliente: relación a veces no hidrata; usar cliente_id explícito
    cliente = venta.cliente
    if cliente is None and getattr(venta, 'cliente_id', None):
        try:
            cliente = Cliente.query.get(venta.cliente_id)
        except Exception:
            cliente = None
    if cliente:
        data['cliente_nombre'] = f"{cliente.nombre or ''} {cliente.apellido or ''}".strip()
        data['cliente_id'] = cliente.id

    lote = venta.lote
    if lote is None and getattr(venta, 'lote_id', None):
        try:
            lote = (
                Lote.query.options(
                    joinedload(Lote.manzana).joinedload(Manzana.fraccion)
                ).get(venta.lote_id)
            )
        except Exception:
            lote = None
    if lote:
        data['lote_id'] = lote.id
        data['lote_numero'] = lote.numero
        manzana = lote.manzana
        if manzana:
            data['manzana_numero'] = manzana.numero
            fraccion = getattr(manzana, 'fraccion', None)
            if fraccion:
                data['fraccion_id'] = fraccion.id
                data['fraccion_numero'] = fraccion.numero
                data['fraccion_nombre'] = fraccion.nombre
                data['ubicacion'] = (
                    f"{fraccion.numero} - {fraccion.nombre} | Mz. {manzana.numero} | Lote {lote.numero}"
                )
            else:
                data['ubicacion'] = f"Mz. {manzana.numero} | Lote {lote.numero}"
        else:
            data['ubicacion'] = f"Lote {lote.numero}"


@cobranzas_bp.route('', methods=['GET'])
@permiso_required('cobranzas', 'listar')
def get_cobranzas(current_user):
    """GET /api/cobranzas - Lista todas las cobranzas"""
    # Solo cuota en joinedload; la venta se resuelve por ID en lote (evita fallos con entrega/refuerzo)
    cobranzas = (
        Cobranza.query.options(joinedload(Cobranza.cuota))
        .order_by(Cobranza.fecha_cobro.desc(), Cobranza.fecha_creacion.desc())
        .all()
    )

    venta_ids = set()
    for cob in cobranzas:
        vi = _safe_int_venta_id(getattr(cob, 'venta_id', None))
        if vi is not None:
            venta_ids.add(vi)
        if cob.cuota is not None:
            vi = _safe_int_venta_id(getattr(cob.cuota, 'venta_id', None))
            if vi is not None:
                venta_ids.add(vi)

    ventas_por_id = {}
    if venta_ids:
        q = (
            Venta.query.options(
                joinedload(Venta.cliente),
                joinedload(Venta.lote).joinedload(Lote.manzana).joinedload(Manzana.fraccion),
            )
            .filter(Venta.id.in_(tuple(venta_ids)))
        )
        for v in q:
            ventas_por_id[v.id] = v

    # Cache por venta para no recalcular saldo operativo por cada fila
    saldo_operacion_por_venta = {}
    for vid in venta_ids:
        try:
            ns = _saldo_pendiente_operacion_venta(int(vid))
            saldo_operacion_por_venta[int(vid)] = ns
        except Exception:
            saldo_operacion_por_venta[int(vid)] = None

    resultado = []
    for cob in cobranzas:
        data = cob.to_dict()
        # Agregar estado de la cobranza
        data['estado_cobranza'] = 'Anulada' if cob.anulado else 'Finalizada'

        # Detectar si incluye un pago adelantado y agregar monto_adelantado
        concepto = data.get('concepto') or ''
        # Detectar si el concepto menciona pago adelantado
        if 'pago adelantado' in concepto.lower() or 'Incluye pago adelantado' in concepto:
            otros_cargos = cob.otros_cargos or 0
            data['monto_adelantado'] = otros_cargos
        else:
            data['monto_adelantado'] = 0

        # Venta: cuotas → cuota.venta_id; entrega/refuerzo → cob.venta_id
        vid = None
        if cob.cuota is not None and getattr(cob.cuota, 'venta_id', None):
            vid = _safe_int_venta_id(cob.cuota.venta_id)
        if vid is None:
            vid = _safe_int_venta_id(getattr(cob, 'venta_id', None))

        venta = ventas_por_id.get(vid) if vid is not None else None
        if venta is None and vid is not None:
            venta = (
                Venta.query.options(
                    joinedload(Venta.cliente),
                    joinedload(Venta.lote).joinedload(Lote.manzana).joinedload(Manzana.fraccion),
                ).get(vid)
            )

        if venta:
            data['venta_id'] = venta.id
            _enriquecer_cliente_ubicacion_desde_venta(data, venta)
            if cob.cuota_id and cob.cuota:
                if not data.get('concepto') or data.get('concepto') == '':
                    data['concepto'] = f"Cuota {cob.cuota.numero_cuota}"
                data['cuota_numero'] = cob.cuota.numero_cuota
            elif not cob.cuota_id:
                if not data.get('concepto') or data.get('concepto') == '':
                    tipo = cob.inferir_tipo_cobranza() if hasattr(cob, 'inferir_tipo_cobranza') else 'cuota'
                    if tipo == 'entrega':
                        data['concepto'] = 'Entrega'
                    elif tipo == 'refuerzo':
                        data['concepto'] = 'Refuerzo'
                    elif tipo == 'contado':
                        data['concepto'] = 'Pago al contado'

        if vid:
            ns = saldo_operacion_por_venta.get(int(vid))
            if ns is not None:
                data['saldo_operacion_actual'] = ns
                tipo_norm = cob.inferir_tipo_cobranza() if hasattr(cob, 'inferir_tipo_cobranza') else (
                    (data.get('tipo_cobranza') or '').strip().lower()
                )
                if data.get('nuevo_saldo') is None and tipo_norm in ('entrega', 'refuerzo'):
                    data['nuevo_saldo'] = ns

        resultado.append(data)
    return jsonify(resultado), 200


@cobranzas_bp.route('/saldo-operacion/<int:venta_id>', methods=['GET'])
@permiso_required('cobranzas', 'listar')
def get_saldo_operacion_venta(current_user, venta_id):
    """Saldo total pendiente de la operación (cuotas + entrega/refuerzos pendientes). Usado por el listado."""
    try:
        saldo = _saldo_pendiente_operacion_venta(venta_id)
        return jsonify({'saldo': saldo}), 200
    except Exception as e:
        logging.warning(f"get_saldo_operacion_venta({venta_id}): {e}")
        return jsonify({'saldo': None}), 200

@cobranzas_bp.route('', methods=['POST'])
@permiso_required('cobranzas', 'agregar')
def create_cobranza(current_user):
    """POST /api/cobranzas - Registra nueva cobranza"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'No se recibieron datos'}), 400
        
        numero_recibo = data.get('numero_recibo') or _generar_numero_recibo()
        numero_factura = (data.get('numero_factura') or '').strip() or None

        # Manejar cobrador_id: si es None o "oficina", guardar como None
        cobrador_id_raw = data.get('cobrador_id')
        if cobrador_id_raw is None or cobrador_id_raw == "oficina":
            cobrador_id_val = None
        else:
            try:
                cobrador_id_val = int(cobrador_id_raw)
            except (ValueError, TypeError):
                cobrador_id_val = None
        
        fecha_cobro = _parse_date(data.get('fecha_cobro'), date.today())
        
        # Validar valores numéricos
        try:
            importe_cuota = float(data.get('importe_cuota') or 0)
        except (ValueError, TypeError):
            importe_cuota = 0
        
        try:
            iva_cobrado = float(data.get('iva_cobrado') or 0)
        except (ValueError, TypeError):
            iva_cobrado = 0
        
        try:
            interes_cobrado = float(data.get('interes_cobrado') or 0)
        except (ValueError, TypeError):
            interes_cobrado = 0
        
        try:
            otros_cargos = float(data.get('otros_cargos') or 0)
        except (ValueError, TypeError):
            otros_cargos = 0
        
        try:
            descuento_capital = float(data.get('descuento_capital') or 0)
        except (ValueError, TypeError):
            descuento_capital = 0
        
        try:
            descuento_interes = float(data.get('descuento_interes') or 0)
        except (ValueError, TypeError):
            descuento_interes = 0
        
        tipo_cobranza_raw = data.get('tipo_cobranza')
        if tipo_cobranza_raw is None:
            tipo_cobranza_raw = data.get('tipoCobranza')
        tipo_cobranza = (tipo_cobranza_raw or 'cuota').strip().lower()
        if tipo_cobranza not in ('cuota', 'entrega', 'refuerzo', 'contado'):
            tipo_cobranza = 'cuota'
        exonerar_interes = bool(data.get('exonerar_interes', False))
        
        venta_id = data.get('venta_id')
        if venta_id is not None and venta_id != '':
            try:
                venta_id = int(venta_id)
            except (ValueError, TypeError):
                venta_id = None
        
        cuota_id = data.get('cuota_id')
        if cuota_id in ('', 0):
            cuota_id = None
        # Fallback defensivo: si llega sin tipo pero el concepto/venta indica contado, tratar como contado
        if tipo_cobranza == 'cuota' and not cuota_id and venta_id:
            try:
                venta_tmp = Venta.query.get(venta_id)
                concepto_raw = str(data.get('concepto') or '').strip().lower()
                if concepto_raw == 'pago al contado' or (venta_tmp and (getattr(venta_tmp, 'forma_pago', '') or '').strip().lower() == 'contado'):
                    tipo_cobranza = 'contado'
            except Exception:
                pass
        if tipo_cobranza == 'entrega':
            cuota_id = None
            if not venta_id:
                return jsonify({'error': 'venta_id requerido para cobro de entrega'}), 400
            venta = Venta.query.get(venta_id)
            if not venta:
                return jsonify({'error': 'Venta no encontrada'}), 404
            monto_entrega = getattr(venta, 'monto_entrega', 0) or 0
            if monto_entrega <= 0:
                return jsonify({'error': 'La venta no tiene monto de entrega definido'}), 400
            # Verificar que no exista ya un cobro de entrega para esta venta
            if Cobranza.query.filter_by(venta_id=venta_id, tipo_cobranza='entrega', anulado=False).first():
                return jsonify({'error': 'Ya se registró el cobro de entrega para esta venta'}), 400
            monto_total = float(monto_entrega)
            # IVA sobre entrega: 70% exenta, 30% gravada (5% => IVA = G/21)
            iva_base_entrega = round(iva_linea_70_30(monto_total, getattr(venta, 'iva_porcentaje', 5) or 5), 2)
            importe_cuota = round(monto_total - iva_base_entrega, 2)  # base (exenta + gravada sin IVA)
            iva_cobrado = iva_base_entrega
            # Interés moratorio ACUMULATIVO sobre la entrega (× meses de atraso) cuando aplica.
            try:
                fec_ent = getattr(venta, 'fecha_entrega', None) or getattr(venta, 'fecha', None)
                if (not exonerar_interes) and fec_ent and _cobra_interes_moratorio_mes_posterior(fecha_cobro, fec_ent):
                    pct_interes = float(getattr(venta, 'porcentaje_interes', 0) or 0)
                    meses_ent = _meses_atraso_calendario(fecha_cobro, fec_ent)
                    interes_cobrado = round(monto_total * (pct_interes / 100) * meses_ent, 2) if pct_interes > 0 else 0
                    if getattr(venta, 'iva_interes', True) and interes_cobrado > 0:
                        iva_cobrado += round(iva_interes_moratorio(interes_cobrado), 2)
            except Exception:
                pass
            concepto = data.get('concepto') or 'Entrega'
        elif tipo_cobranza == 'refuerzo':
            cuota_id = None
            if not venta_id:
                return jsonify({'error': 'venta_id requerido para cobro de refuerzo'}), 400
            venta = Venta.query.get(venta_id)
            if not venta:
                return jsonify({'error': 'Venta no encontrada'}), 404
            monto_refuerzo = float(venta.refuerzo or 0)
            if monto_refuerzo <= 0:
                return jsonify({'error': 'La venta no tiene monto de refuerzo anual definido'}), 400
            # Inferir Refuerzo N: cantidad de cobranzas refuerzo ya registradas + 1
            n_refuerzos = Cobranza.query.filter_by(venta_id=venta_id, tipo_cobranza='refuerzo', anulado=False).count()
            numero_refuerzo = n_refuerzos + 1
            concepto = data.get('concepto') or f'Refuerzo {numero_refuerzo}'
            monto_total = float(data.get('importe_cuota') or monto_refuerzo)
            # IVA sobre refuerzo: misma regla que entrega/cuotas
            iva_cobrado = round(iva_linea_70_30(monto_total, getattr(venta, 'iva_porcentaje', 5) or 5), 2)
            # Fecha de vencimiento de refuerzo (anual): fecha_primer_refuerzo + (n-1) años
            try:
                base_ref = getattr(venta, 'fecha_primer_refuerzo', None) or getattr(venta, 'fecha_inicio', None) or getattr(venta, 'fecha', None)
                if base_ref:
                    fecha_venc_refuerzo = date(base_ref.year + (numero_refuerzo - 1), base_ref.month, base_ref.day)
                    if (not exonerar_interes) and _cobra_interes_moratorio_mes_posterior(fecha_cobro, fecha_venc_refuerzo):
                        pct_interes = float(getattr(venta, 'porcentaje_interes', 0) or 0)
                        meses_ref = _meses_atraso_calendario(fecha_cobro, fecha_venc_refuerzo)
                        interes_cobrado = round(monto_total * (pct_interes / 100) * meses_ref, 2) if pct_interes > 0 else 0
                        if getattr(venta, 'iva_interes', True) and interes_cobrado > 0:
                            iva_cobrado += round(iva_interes_moratorio(interes_cobrado), 2)
            except Exception:
                pass
            importe_cuota = round(monto_total - iva_cobrado, 2)  # base (exenta + gravada sin IVA)
        elif tipo_cobranza == 'contado':
            # Pago al contado: se cobra el precio_neto completo de la venta sin cuotas
            cuota_id = None
            if not venta_id:
                return jsonify({'error': 'venta_id requerido para pago al contado'}), 400
            venta = Venta.query.get(venta_id)
            if not venta:
                return jsonify({'error': 'Venta no encontrada'}), 404
            forma_pago_venta = (getattr(venta, 'forma_pago', '') or '').strip().lower()
            if forma_pago_venta != 'contado':
                return jsonify({'error': 'La venta no es de tipo Contado'}), 400
            # Verificar que no exista ya un cobro contado para esta venta
            if Cobranza.query.filter_by(venta_id=venta_id, tipo_cobranza='contado', anulado=False).first():
                return jsonify({'error': 'Ya se registró el pago al contado para esta venta'}), 400
            precio_neto = float(getattr(venta, 'precio_neto', 0) or getattr(venta, 'precio', 0) or 0)
            if precio_neto <= 0:
                return jsonify({'error': 'La venta no tiene precio definido'}), 400
            monto_total = precio_neto
            # IVA sobre contado: 70% exenta, 30% gravada (5% => IVA = G/21)
            iva_cobrado = round(iva_linea_70_30(monto_total, getattr(venta, 'iva_porcentaje', 5) or 5), 2)
            importe_cuota = round(monto_total - iva_cobrado, 2)  # base (exenta + gravada sin IVA)
            concepto = data.get('concepto') or 'Pago al contado'
        else:
            if not cuota_id:
                return jsonify({'error': 'cuota_id requerido para cobro de cuota'}), 400
            try:
                cuota_tmp = Cuota.query.get(cuota_id)
                venta_id = _safe_int_venta_id(getattr(cuota_tmp, 'venta_id', None)) if cuota_tmp else None
            except Exception:
                venta_id = None
            # Ajuste: Si el concepto incluye "pago adelantado", actualizar el concepto de la cobranza y de la cuota
            concepto = data.get('concepto') or 'Cuota'
            concepto_lower = concepto.lower()
            es_adelantado = 'pago adelantado' in concepto_lower or data.get('pago_adelantado', False)
            if es_adelantado and cuota_tmp:
                concepto = f"Pago adelantado - Cuota {cuota_tmp.numero_cuota}"
                cuota_tmp.concepto = concepto
                _normalizar_cuota_a_costo_canonico(
                    cuota_tmp, getattr(cuota_tmp, 'venta', None), fecha_cobro, exonerar_interes
                )
                saldo_anterior = cuota_tmp.saldo if cuota_tmp.saldo is not None else cuota_tmp.total
                nuevo_saldo = max(0, (saldo_anterior or 0) - importe_cuota)
                cuota_tmp.saldo = nuevo_saldo
                if nuevo_saldo <= 0.01:
                    cuota_tmp.estado = 'Pagada'
                    cuota_tmp.saldo = 0
                db.session.add(cuota_tmp)
            # Si no es pago adelantado, dejar el concepto normal

        if not exonerar_interes:
            if tipo_cobranza == 'entrega' and venta_id:
                va = Venta.query.get(venta_id)
                if va:
                    fec_ent = getattr(va, 'fecha_entrega', None) or getattr(va, 'fecha', None)
                    if fec_ent:
                        fv = fec_ent.date() if isinstance(fec_ent, datetime) else fec_ent
                        if not _cobra_interes_moratorio_mes_posterior(fecha_cobro, fv):
                            interes_cobrado = 0.0
            elif tipo_cobranza == 'cuota' and cuota_id:
                cq = Cuota.query.get(cuota_id)
                if cq and cq.fecha_vencimiento:
                    fcv = cq.fecha_vencimiento
                    if isinstance(fcv, datetime):
                        fcv = fcv.date()
                    if not _cobra_interes_moratorio_mes_posterior(fecha_cobro, fcv):
                        interes_cobrado = 0.0
        
        concepto = _asegurar_sufijo_concepto_cobro(concepto)
        cobranza = Cobranza(
            numero_recibo=numero_recibo,
            numero_factura=numero_factura,
            cuota_id=cuota_id,
            venta_id=venta_id,
            tipo_cobranza=tipo_cobranza,
            fecha_cobro=fecha_cobro,
            cobrador_id=cobrador_id_val,
            concepto=concepto,
            importe_cuota=importe_cuota,
            iva_cobrado=iva_cobrado,
            interes_cobrado=interes_cobrado,
            otros_cargos=otros_cargos,
            descuento_capital=descuento_capital,
            descuento_interes=descuento_interes
        )
        
        # Calcular totales
        cobranza.subtotal = (importe_cuota + interes_cobrado + otros_cargos -
                            descuento_capital - descuento_interes)
        cobranza.total_cobrado = cobranza.subtotal + iva_cobrado
        
        # Comisión administrativa: para entrega/refuerzo/contado usar fracción de la venta; para cuota ya calculado abajo
        comision_admin = 0.0
        if tipo_cobranza in ('entrega', 'refuerzo', 'contado') and venta_id:
            try:
                from models import Lote, Manzana, Fraccion
                venta = Venta.query.get(venta_id)
                if venta and venta.lote:
                    lote = venta.lote
                    manzana = getattr(lote, 'manzana', None)
                    fraccion = manzana.fraccion if manzana else None
                    if fraccion and (getattr(fraccion, 'comision_administracion_cuotas', None) or getattr(fraccion, 'comision_administracion_contado', None) or fraccion.comision_administracion):
                        base_comision = importe_cuota + interes_cobrado
                        pct = getattr(fraccion, 'comision_administracion_contado', None) or getattr(fraccion, 'comision_administracion_cuotas', None) or fraccion.comision_administracion or 0
                        if pct and float(pct) > 0:
                            comision_admin = base_comision * (float(pct) / 100)
                        cobranza.comision_administrativa = round(comision_admin, 2)
            except Exception as e:
                logging.warning(f"Error calculando comisión administrativa entrega/refuerzo/contado: {e}")
        
        # Comisión administrativa para cobro de cuota
        cuota_id = data.get('cuota_id') if tipo_cobranza == 'cuota' else None
        comision_admin = 0.0
        if cuota_id:
            try:
                from models import Lote, Manzana, Fraccion
                cuota = Cuota.query.get(cuota_id)
                if cuota and cuota.venta and cuota.venta.lote:
                    venta = cuota.venta
                    lote = cuota.venta.lote
                    manzana = getattr(lote, 'manzana', None)
                    fraccion = manzana.fraccion if manzana else None
                    if fraccion:
                        # ¿Cuota en rango "por venta" (100% a inmobiliaria)? -> no comisión administrativa
                        def _cuota_en_rango_venta(num_cuota, cuotas_str):
                            if not cuotas_str or not str(cuotas_str).strip():
                                return False
                            try:
                                partes = str(cuotas_str).replace(',', '-').split('-')
                                for p in partes:
                                    p = p.strip()
                                    if not p:
                                        continue
                                    if ' ' in p:
                                        ini, fin = p.split(None, 1)
                                        if int(ini) <= num_cuota <= int(fin):
                                            return True
                                    else:
                                        if int(p) == num_cuota:
                                            return True
                                return False
                            except Exception:
                                return False
                        if _cuota_en_rango_venta(cuota.numero_cuota, fraccion.cuotas_comision) and (fraccion.comision_venta or 0) > 0:
                            comision_admin = 0.0
                        else:
                            base_comision = importe_cuota + interes_cobrado
                            pct = None
                            if (getattr(fraccion, 'comision_administracion_cuotas', None) or 0) > 0 or (getattr(fraccion, 'comision_administracion_contado', None) or 0) > 0:
                                if (venta.forma_pago or '').lower() == 'contado':
                                    pct = getattr(fraccion, 'comision_administracion_contado', None) or fraccion.comision_administracion
                                else:
                                    pct = getattr(fraccion, 'comision_administracion_cuotas', None) or fraccion.comision_administracion
                            else:
                                pct = fraccion.comision_administracion
                            if pct and float(pct) > 0:
                                comision_admin = base_comision * (float(pct) / 100)
                        cobranza.comision_administrativa = round(comision_admin, 2)
            except Exception as e:
                logging.warning(f"Error calculando comisión administrativa: {e}")
        
        # Actualizar cuota (solo para tipo cuota)
        if tipo_cobranza == 'cuota' and cuota_id:
            try:
                cuota = Cuota.query.get(cuota_id)
                if cuota:
                    _normalizar_cuota_a_costo_canonico(
                        cuota, getattr(cuota, 'venta', None), fecha_cobro, exonerar_interes
                    )
                    saldo_anterior = cuota.saldo if cuota.saldo is not None else cuota.total
                    aplicado_al_saldo = importe_cuota + interes_cobrado + iva_cobrado
                    nuevo_saldo = max(0, (saldo_anterior or 0) - aplicado_al_saldo)
                    cuota.saldo = nuevo_saldo
                    if nuevo_saldo <= 0.01:
                        cuota.estado = 'Pagada'
                        cuota.saldo = 0
                    if venta_id:
                        ns_op = _saldo_pendiente_operacion_venta(venta_id)
                        cobranza.nuevo_saldo = ns_op if ns_op is not None else nuevo_saldo
                    else:
                        cobranza.nuevo_saldo = nuevo_saldo
                    db.session.add(cuota)
            except Exception as e:
                logging.warning(f"Error actualizando cuota {cuota_id}: {e}")
        
        db.session.add(cobranza)
        db.session.flush()
        # Saldo operativo ACTUAL tras cualquier cobro con venta asociada
        if venta_id:
            try:
                ns = _saldo_pendiente_operacion_venta(venta_id)
                if ns is not None:
                    cobranza.nuevo_saldo = ns
            except Exception as e:
                logging.warning(f"Error calculando nuevo_saldo operación: {e}")
        db.session.commit()
        
        return jsonify(cobranza.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        logging.error(f"Error en create_cobranza: {e}", exc_info=True)
        return jsonify({'error': f'Error al crear la cobranza: {str(e)}'}), 500

@cobranzas_bp.route('/cuotas-vencidas', methods=['GET'])
@permiso_required('cobranzas', 'listar')
def get_cuotas_vencidas(current_user):
    """GET /api/cobranzas/cuotas-vencidas - Obtiene cuotas pendientes y venta activa"""
    fraccion_id = request.args.get('fraccion_id', type=int)
    manzana_param = request.args.get('manzana')
    lote_num = request.args.get('lote', type=int)
    
    if not (fraccion_id and manzana_param and lote_num):
        return jsonify({'error': 'Fracción, manzana y lote requeridos'}), 400
    
    from models import Manzana, Lote
    
    # Manejar manzana que puede ser número o string (ej: "1A", "B2")
    # Intentar convertir a int, si falla usar el string directamente
    try:
        manzana_num = int(manzana_param)
        manzana = Manzana.query.filter_by(fraccion_id=fraccion_id, numero=manzana_num).first()
    except (ValueError, TypeError):
        # Si tiene letras, buscar por string
        manzana = Manzana.query.filter_by(fraccion_id=fraccion_id).filter(
            Manzana.numero == str(manzana_param)
        ).first()
    if not manzana:
        return jsonify({'error': 'Manzana no encontrada'}), 404
    
    lote = Lote.query.filter_by(manzana_id=manzana.id, id=lote_num).first()
    if not lote:
        return jsonify({'error': 'Lote no encontrado'}), 404
    
    # Obtener la venta activa más reciente del lote (solo la última venta activa)
    venta_activa = Venta.query.filter(
        Venta.lote_id == lote.id,
        Venta.estado.in_(['Vendido', 'Activo'])
    ).order_by(Venta.fecha_creacion.desc(), Venta.id.desc()).first()
    
    if not venta_activa:
        return jsonify({
            'cuotas': [],
            'venta': None,
            'cliente': None
        }), 200

    # Operación totalmente cobrada: no hay nada que registrar en cobranzas
    try:
        saldo_op = _saldo_pendiente_operacion_venta(int(venta_activa.id))
    except Exception:
        saldo_op = None
    if saldo_op is not None and float(saldo_op) <= 0.01:
        return jsonify({
            'cuotas': [],
            'venta': None,
            'cliente': None,
            'motivo': 'operacion_saldada',
        }), 200
    
    # --- Venta al contado: retornar ítem virtual "Pago al contado" si aún no se cobró ---
    forma_pago_venta = (getattr(venta_activa, 'forma_pago', '') or '').strip().lower()
    if forma_pago_venta == 'contado':
        ya_cobro_contado = Cobranza.query.filter_by(
            venta_id=venta_activa.id, tipo_cobranza='contado', anulado=False
        ).first() is not None
        cuotas_contado = []
        if not ya_cobro_contado:
            precio_neto = float(getattr(venta_activa, 'precio_neto', 0) or getattr(venta_activa, 'precio', 0) or 0)
            iva_pct = getattr(venta_activa, 'iva_porcentaje', None) or 5
            cap_ct, iva_ct, tot_ct = _desglose_iva_monto_linea(precio_neto, iva_pct)
            cuotas_contado.append({
                'id': 'contado',
                'numero_cuota': 0,
                'es_contado': True,
                'fecha_vencimiento': venta_activa.fecha.isoformat() if venta_activa.fecha else None,
                'capital': cap_ct,
                'interes': 0,
                'iva': iva_ct,
                'total': tot_ct,
                'estado': 'Pendiente',
                'saldo': tot_ct,
                'venta_id': venta_activa.id,
            })
        try:
            venta_dict = venta_activa.to_dict()
            if venta_activa.cliente:
                venta_dict['cliente'] = venta_activa.cliente.to_dict()
            if venta_activa.lote:
                venta_dict['lote'] = venta_activa.lote.to_dict()
            venta_dict['cuotas'] = cuotas_contado
            venta_dict['ya_cobro_contado'] = ya_cobro_contado
            return jsonify({
                'cuotas': cuotas_contado,
                'venta': venta_dict,
                'cliente': venta_activa.cliente.to_dict() if venta_activa.cliente else None
            }), 200
        except Exception as e:
            logging.error(f"Error generando respuesta contado: {e}")
            return jsonify({'cuotas': cuotas_contado, 'venta': None, 'cliente': None}), 200
    
    # Obtener TODAS las cuotas pendientes (no solo vencidas) para permitir pagos adelantados
    # Filtrar por estado Y por saldo > 0 (o saldo es None, que significa que no se ha pagado nada)
    # Usar distinct() para evitar duplicados
    cuotas = Cuota.query.filter(
        Cuota.venta_id == venta_activa.id,
        Cuota.estado.in_(['Pendiente', 'Vencida']),
        db.or_(
            Cuota.saldo > 0,
            Cuota.saldo.is_(None)
        )
    ).order_by(Cuota.numero_cuota.asc()).all()
    
    # Eliminar duplicados por id (por si acaso)
    cuotas_unicas = {}
    for cuota in cuotas:
        if cuota.id not in cuotas_unicas:
            cuotas_unicas[cuota.id] = cuota
    cuotas = list(cuotas_unicas.values())
    
    fecha_actual = date.today()
    cuotas_con_interes = []
    cob_map = _cobrado_por_cuota_venta(venta_activa.id)

    # Verificar que venta_activa existe antes de usarla
    if not venta_activa:
        return jsonify({
            'cuotas': [],
            'venta': None,
            'cliente': None
        }), 200

    canon_venta = _costo_canonico_linea_cuota(venta_activa)
    cuotas_autosanadas = False
    try:
        for cuota in cuotas:
            try:
                cuota_dict = cuota.to_dict()
                cap_n, iva_c, interes, total_line = _montos_cuota_vigentes_calendario(
                    cuota, venta_activa, fecha_actual
                )
                cuota_dict['capital'] = cap_n
                cuota_dict['iva'] = iva_c
                cuota_dict['interes'] = interes
                cuota_dict['total'] = total_line
                cuota_dict['total_programado'] = _total_cuota_linea_programada(cuota, venta_activa)
                cobrado_cuota = float(cob_map.get(cuota.id, 0) or 0)
                saldo_calc = _saldo_cuota_tras_recalculo(
                    cuota, total_line, cobrado_cuota, canon_venta if canon_venta > 0 else None
                )
                cuota_dict['saldo'] = saldo_calc
                # Auto-healing: si el cobrado ya cubre el costo canónico, marca Pagada en BD
                # (solucionando datos viejos donde el saldo quedó residual por bugs históricos).
                if (
                    canon_venta > 0
                    and cobrado_cuota + 1.0 >= canon_venta
                    and cuota.estado != 'Pagada'
                ):
                    cuota.estado = 'Pagada'
                    cuota.saldo = 0
                    cuota_dict['estado'] = 'Pagada'
                    cuota_dict['saldo'] = 0
                    db.session.add(cuota)
                    cuotas_autosanadas = True

                cuotas_con_interes.append(cuota_dict)
            except Exception as e:
                # Si hay error con una cuota específica, usar su valor original
                logging.warning(f"Error procesando cuota {cuota.id if cuota and hasattr(cuota, 'id') else 'unknown'}: {e}")
                try:
                    cuotas_con_interes.append(cuota.to_dict())
                except:
                    # Si ni siquiera podemos obtener el dict, saltar esta cuota
                    pass
    except Exception as e:
        # Si hay error general, usar las cuotas sin modificar
        logging.error(f"Error calculando intereses moratorios: {e}")
        import traceback
        logging.error(traceback.format_exc())
        try:
            cuotas_con_interes = [c.to_dict() for c in cuotas]
        except:
            cuotas_con_interes = []
    
    # Persistir el auto-healing si hubo cambios
    if cuotas_autosanadas:
        try:
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            logging.warning(f"Error persistiendo auto-healing de cuotas: {e}")

    # Quitar de la lista las cuotas auto-sanadas (ahora son Pagadas, no van en "vencidas")
    cuotas_con_interes = [c for c in cuotas_con_interes if (c.get('estado') or '').strip() != 'Pagada']

    # Si la venta tiene monto_entrega y aún no se cobró, agregar "Entrega" como primer ítem (antes de cuota 1)
    monto_entrega = getattr(venta_activa, 'monto_entrega', 0) or 0
    ya_cobro_entrega = (Cobranza.query.filter_by(venta_id=venta_activa.id, tipo_cobranza='entrega', anulado=False).first() is not None) if monto_entrega > 0 else True
    if monto_entrega > 0 and not ya_cobro_entrega:
        iva_pct = getattr(venta_activa, 'iva_porcentaje', None) or 5
        cap_ent, iva_ent, tot_ent = _desglose_iva_monto_linea(monto_entrega, iva_pct)
        fec_entrega = getattr(venta_activa, 'fecha_entrega', None) or venta_activa.fecha
        item_entrega = {
            'id': 'entrega',
            'numero_cuota': 0,
            'es_entrega': True,
            'fecha_vencimiento': fec_entrega.isoformat() if fec_entrega else None,
            'capital': cap_ent,
            'interes': 0,
            'iva': iva_ent,
            'total': tot_ent,
            'estado': 'Pendiente',
            'saldo': tot_ent,
            'venta_id': venta_activa.id,
        }
        cuotas_con_interes.insert(0, item_entrega)
    
    # Incluir información de la venta y cliente en la respuesta
    try:
        venta_dict = venta_activa.to_dict()
        if venta_activa.cliente:
            venta_dict['cliente'] = venta_activa.cliente.to_dict()
        if venta_activa.lote:
            venta_dict['lote'] = venta_activa.lote.to_dict()
        
        venta_dict['cuotas'] = cuotas_con_interes
        venta_dict['monto_entrega'] = monto_entrega
        venta_dict['ya_cobro_entrega'] = ya_cobro_entrega
        venta_dict['refuerzo_anual'] = float(venta_activa.refuerzo or 0)
        venta_dict['cantidad_refuerzos_pagados'] = Cobranza.query.filter_by(venta_id=venta_activa.id, tipo_cobranza='refuerzo', anulado=False).count()
        
        return jsonify({
            'cuotas': cuotas_con_interes,
            'venta': venta_dict,
            'cliente': venta_activa.cliente.to_dict() if venta_activa.cliente else None
        }), 200
    except Exception as e:
        logging.error(f"Error generando respuesta: {e}")
        import traceback
        logging.error(traceback.format_exc())
        # Devolver respuesta mínima en caso de error
        return jsonify({
            'cuotas': cuotas_con_interes,
            'venta': None,
            'cliente': None
        }), 200


def _fecha_pago_cuota(cuota_id):
    cob = Cobranza.query.filter_by(cuota_id=cuota_id, anulado=False).order_by(
        Cobranza.fecha_cobro.desc()
    ).first()
    return cob.fecha_cobro.isoformat() if cob else None


def _datos_cuota_pagada_estado_cuenta(cuota, venta_id):
    """
    Fecha y montos del cobro real para una cuota Pagada (PDF estado de cuenta).
    Cubre POST /cobranzas (cuota_id en la fila) y /registrar-multiple (desglose_cuotas_json).
    Incluye cobranzas cuyo venta_id es NULL pero cuota_id pertenece a esta venta.
    """
    cid = int(cuota.id)
    vid = int(venta_id)
    if int(getattr(cuota, "venta_id", 0) or 0) != vid:
        return None
    ids_rows = db.session.query(Cuota.id).filter(Cuota.venta_id == vid).all()
    cuota_ids_set = {int(r[0]) for r in ids_rows}
    if not cuota_ids_set:
        return None
    cobs = (
        Cobranza.query.filter(
            Cobranza.anulado == False,
            db.or_(
                Cobranza.venta_id == vid,
                Cobranza.cuota_id.in_(cuota_ids_set),
            ),
        )
        .order_by(Cobranza.fecha_cobro.asc(), Cobranza.id.asc())
        .all()
    )
    seen = {}
    for cob in cobs:
        seen[cob.id] = cob
    cobs = sorted(seen.values(), key=lambda c: (c.fecha_cobro, c.id))
    for cob in cobs:
        dj_raw = (getattr(cob, "desglose_cuotas_json", None) or "").strip()
        if not dj_raw:
            if cob.cuota_id is not None and int(cob.cuota_id) == cid:
                return {
                    "fecha_pago": cob.fecha_cobro.isoformat(),
                    "capital": float(cob.importe_cuota or 0),
                    "interes": float(cob.interes_cobrado or 0),
                    "iva": float(cob.iva_cobrado or 0),
                    "total": float(cob.total_cobrado or 0),
                }
            continue
        try:
            data = json.loads(dj_raw)
        except Exception:
            continue
        lineas = data.get("lineas") or []
        match_ln = None
        for ln in lineas:
            try:
                if int(ln.get("cuota_id") or 0) == cid:
                    match_ln = ln
                    break
            except (TypeError, ValueError):
                continue
        if match_ln is None:
            continue
        fp = cob.fecha_cobro.isoformat()
        if any(k in match_ln for k in ("capital", "interes", "iva")):
            cap = float(match_ln.get("capital") or 0)
            ints = float(match_ln.get("interes") or 0)
            iv = float(match_ln.get("iva") or 0)
            return {
                "fecha_pago": fp,
                "capital": cap,
                "interes": ints,
                "iva": iv,
                "total": cap + ints + iv,
            }
        sum_apl = sum(float(x.get("aplicado_al_saldo") or 0) for x in lineas)
        apl = float(match_ln.get("aplicado_al_saldo") or 0)
        f = apl / sum_apl if sum_apl > 0.01 else 1.0
        return {
            "fecha_pago": fp,
            "capital": float(cob.importe_cuota or 0) * f,
            "interes": float(cob.interes_cobrado or 0) * f,
            "iva": float(cob.iva_cobrado or 0) * f,
            "total": float(cob.total_cobrado or 0) * f,
        }
    return None


def _build_lista_estado_cuenta_completo(venta_activa):
    """
    Plan completo para PDF: todas las cuotas (Pagada con fecha_pago), entrega cobrada/pendiente,
    refuerzos cobrados y proyectados pendientes.
    """
    fecha_actual = date.today()
    cuotas_con_interes = []
    cob_map = _cobrado_por_cuota_venta(venta_activa.id)
    canon_venta = _costo_canonico_linea_cuota(venta_activa)

    cuotas_db = Cuota.query.filter_by(venta_id=venta_activa.id).order_by(Cuota.numero_cuota.asc()).all()
    cuotas_autosanadas = False
    for cuota in cuotas_db:
        try:
            # Auto-healing: si lo cobrado cubre el costo canónico, marcar Pagada (datos viejos).
            cobrado_cuota = float(cob_map.get(cuota.id, 0) or 0)
            if (
                canon_venta > 0
                and cobrado_cuota + 1.0 >= canon_venta
                and cuota.estado != 'Pagada'
            ):
                cuota.estado = 'Pagada'
                cuota.saldo = 0
                db.session.add(cuota)
                cuotas_autosanadas = True

            cuota_dict = cuota.to_dict()
            if cuota.estado == 'Pagada':
                ext = _datos_cuota_pagada_estado_cuenta(cuota, venta_activa.id)
                if ext:
                    ext = _ext_cuota_pagada_pdf_normalizado(ext, venta_activa, cuota)
                    cuota_dict['fecha_pago'] = ext['fecha_pago']
                    cuota_dict['capital'] = ext['capital']
                    cuota_dict['interes'] = ext['interes']
                    cuota_dict['iva'] = ext['iva']
                    cuota_dict['total'] = ext['total']
                    cuota_dict['saldo'] = 0
                else:
                    fp = _fecha_pago_cuota(cuota.id)
                    if fp:
                        cuota_dict['fecha_pago'] = fp
                    cob_direct = (
                        Cobranza.query.filter_by(cuota_id=cuota.id, anulado=False)
                        .order_by(Cobranza.fecha_cobro.desc())
                        .first()
                    )
                    dj_d = (getattr(cob_direct, "desglose_cuotas_json", None) or "").strip() if cob_direct else ""
                    if cob_direct and not dj_d:
                        cq = getattr(cob_direct, "cuota", None)
                        if cq is not None and int(getattr(cq, "venta_id", 0) or 0) == int(venta_activa.id):
                            ext_fb = {
                                'capital': float(cob_direct.importe_cuota or 0),
                                'interes': float(cob_direct.interes_cobrado or 0),
                                'iva': float(cob_direct.iva_cobrado or 0),
                                'total': float(cob_direct.total_cobrado or 0),
                            }
                            ext_fb = _ext_cuota_pagada_pdf_normalizado(ext_fb, venta_activa, cuota)
                            cuota_dict['capital'] = ext_fb['capital']
                            cuota_dict['interes'] = ext_fb['interes']
                            cuota_dict['iva'] = ext_fb['iva']
                            cuota_dict['total'] = ext_fb['total']
                            cuota_dict['saldo'] = 0
                cuota_dict['total_programado'] = _total_cuota_linea_programada(cuota, venta_activa)
                cuotas_con_interes.append(cuota_dict)
                continue

            cap_n, iva_c, interes, total_line = _montos_cuota_vigentes_calendario(
                cuota, venta_activa, fecha_actual
            )
            cuota_dict['capital'] = cap_n
            cuota_dict['iva'] = iva_c
            cuota_dict['interes'] = interes
            cuota_dict['total'] = total_line
            cuota_dict['total_programado'] = _total_cuota_linea_programada(cuota, venta_activa)
            cuota_dict['saldo'] = _saldo_cuota_tras_recalculo(
                cuota, total_line, cobrado_cuota, canon_venta if canon_venta > 0 else None
            )

            cuotas_con_interes.append(cuota_dict)
        except Exception as e:
            logging.warning(f"estado-cuenta-detalle cuota {getattr(cuota, 'id', '?')}: {e}")
            try:
                cuotas_con_interes.append(cuota.to_dict())
            except Exception:
                pass

    if cuotas_autosanadas:
        try:
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            logging.warning(f"Error persistiendo auto-healing en estado de cuenta: {e}")

    monto_entrega = getattr(venta_activa, 'monto_entrega', 0) or 0
    ya_cobro_entrega = (
        Cobranza.query.filter_by(venta_id=venta_activa.id, tipo_cobranza='entrega', anulado=False).first()
        is not None
    ) if monto_entrega > 0 else True

    if monto_entrega > 0:
        iva_pct = getattr(venta_activa, 'iva_porcentaje', None) or 5
        cap_ent, iva_ent, tot_ent = _desglose_iva_monto_linea(monto_entrega, iva_pct)
        fec_entrega = getattr(venta_activa, 'fecha_entrega', None) or venta_activa.fecha
        item_entrega = {
            'id': 'entrega',
            'numero_cuota': 0,
            'es_entrega': True,
            'fecha_vencimiento': fec_entrega.isoformat() if fec_entrega else None,
            'capital': cap_ent,
            'interes': 0,
            'iva': iva_ent,
            'total': tot_ent,
            'venta_id': venta_activa.id,
        }
        if not ya_cobro_entrega:
            item_entrega['estado'] = 'Pendiente'
            item_entrega['saldo'] = tot_ent
        else:
            cob_ent = Cobranza.query.filter_by(
                venta_id=venta_activa.id, tipo_cobranza='entrega', anulado=False
            ).first()
            item_entrega['estado'] = 'Pagada'
            item_entrega['saldo'] = 0
            if cob_ent:
                item_entrega['fecha_pago'] = cob_ent.fecha_cobro.isoformat()
        cuotas_con_interes.insert(0, item_entrega)

    cob_refs = Cobranza.query.filter_by(
        venta_id=venta_activa.id, tipo_cobranza='refuerzo', anulado=False
    ).order_by(Cobranza.fecha_cobro.asc()).all()
    for idx, cob in enumerate(cob_refs):
        n = idx + 1
        cuotas_con_interes.append({
            'id': f'refuerzo-cobrado-{cob.id}',
            'numero_cuota': f'Refuerzo {n}',
            'es_refuerzo': True,
            'fecha_vencimiento': cob.fecha_cobro.isoformat(),
            'capital': float(cob.importe_cuota or 0),
            'interes': float(cob.interes_cobrado or 0),
            'iva': float(cob.iva_cobrado or 0),
            'total': float(cob.total_cobrado or 0),
            'estado': 'Pagada',
            'saldo': 0,
            'fecha_pago': cob.fecha_cobro.isoformat(),
        })

    n_ref_pag = len(cob_refs)
    total_ref = int(getattr(venta_activa, 'cantidad_refuerzos', 0) or 0)
    pendientes_ref = max(0, total_ref - n_ref_pag)
    monto_ref = float(getattr(venta_activa, 'refuerzo', 0) or 0)
    iva_pct_r = getattr(venta_activa, 'iva_porcentaje', None) or 5
    fecha_base = getattr(venta_activa, 'fecha_primer_refuerzo', None) or getattr(
        venta_activa, 'fecha_inicio', None
    ) or getattr(venta_activa, 'fecha', None)
    for i in range(pendientes_ref):
        n = n_ref_pag + i + 1
        cap, iva, tot = _desglose_iva_monto_linea(monto_ref, iva_pct_r)
        fecha_ref = None
        if fecha_base:
            try:
                if isinstance(fecha_base, date):
                    fb = fecha_base
                elif isinstance(fecha_base, datetime):
                    fb = fecha_base.date()
                else:
                    fb = datetime.fromisoformat(str(fecha_base).split('T')[0]).date()
                fd = date(fb.year + (n - 1), fb.month, fb.day)
                fecha_ref = fd.isoformat()
            except Exception:
                fecha_ref = None
        cuotas_con_interes.append({
            'id': f'refuerzo-pendiente-{n}',
            'numero_cuota': f'Refuerzo {n}',
            'es_refuerzo': True,
            'fecha_vencimiento': fecha_ref,
            'capital': cap,
            'interes': 0,
            'iva': iva,
            'total': tot,
            'estado': 'Pendiente',
            'saldo': tot,
        })

    return cuotas_con_interes


@cobranzas_bp.route('/estado-cuenta-detalle', methods=['GET'])
@permiso_required('cobranzas', 'listar')
def get_estado_cuenta_detalle(current_user):
    """Mismo criterio que cuotas-vencidas pero incluye cuotas pagadas, fechas de pago y plan completo (PDF)."""
    fraccion_id = request.args.get('fraccion_id', type=int)
    manzana_param = request.args.get('manzana')
    lote_num = request.args.get('lote', type=int)

    if not (fraccion_id and manzana_param and lote_num):
        return jsonify({'error': 'Fracción, manzana y lote requeridos'}), 400

    from models import Manzana, Lote

    try:
        manzana_num = int(manzana_param)
        manzana = Manzana.query.filter_by(fraccion_id=fraccion_id, numero=manzana_num).first()
    except (ValueError, TypeError):
        manzana = Manzana.query.filter_by(fraccion_id=fraccion_id).filter(
            Manzana.numero == str(manzana_param)
        ).first()
    if not manzana:
        return jsonify({'error': 'Manzana no encontrada'}), 404

    lote = Lote.query.filter_by(manzana_id=manzana.id, id=lote_num).first()
    if not lote:
        return jsonify({'error': 'Lote no encontrado'}), 404

    venta_activa = Venta.query.filter(
        Venta.lote_id == lote.id,
        Venta.estado.in_(['Vendido', 'Activo'])
    ).order_by(Venta.fecha_creacion.desc(), Venta.id.desc()).first()

    if not venta_activa:
        return jsonify({'cuotas': [], 'venta': None, 'cliente': None}), 200

    try:
        cuotas_con_interes = _build_lista_estado_cuenta_completo(venta_activa)
        venta_dict = venta_activa.to_dict()
        if venta_activa.cliente:
            venta_dict['cliente'] = venta_activa.cliente.to_dict()
        if venta_activa.lote:
            venta_dict['lote'] = venta_activa.lote.to_dict()

        monto_entrega = getattr(venta_activa, 'monto_entrega', 0) or 0
        ya_cobro_entrega = (
            Cobranza.query.filter_by(venta_id=venta_activa.id, tipo_cobranza='entrega', anulado=False).first()
            is not None
        ) if monto_entrega > 0 else True

        venta_dict['cuotas'] = cuotas_con_interes
        venta_dict['monto_entrega'] = monto_entrega
        venta_dict['ya_cobro_entrega'] = ya_cobro_entrega
        venta_dict['refuerzo_anual'] = float(venta_activa.refuerzo or 0)
        venta_dict['cantidad_refuerzos_pagados'] = Cobranza.query.filter_by(
            venta_id=venta_activa.id, tipo_cobranza='refuerzo', anulado=False
        ).count()
        venta_dict['estado_cuenta_completo'] = True

        return jsonify({
            'cuotas': cuotas_con_interes,
            'venta': venta_dict,
            'cliente': venta_activa.cliente.to_dict() if venta_activa.cliente else None
        }), 200
    except Exception as e:
        logging.error(f"Error estado-cuenta-detalle: {e}", exc_info=True)
        return jsonify({'error': str(e)}), 500


# DEPRECATED: Este endpoint ya no se usa. Usar /cuotas-vencidas con fracción-manzana-lote
# @cobranzas_bp.route('/cliente/<int:cliente_id>/cuotas', methods=['GET'])
# @token_required
# def get_cliente_cuotas(current_user, cliente_id):
#     """DEPRECATED: Usar /cuotas-vencidas con fracción-manzana-lote"""
#     return jsonify({'error': 'Este endpoint está deprecado. Use /cuotas-vencidas con fracción-manzana-lote'}), 410

@cobranzas_bp.route('/actualizar-numero-factura', methods=['PATCH'])
@permiso_required('cobranzas', 'editar')
def actualizar_numero_factura_lote(current_user):
    """Actualiza el número de factura en uno o más recibos del mismo cobro."""
    data = request.get_json() or {}
    raw_ids = data.get('cobranza_ids')
    nuevo = (data.get('numero_factura') or '').strip()
    if not isinstance(raw_ids, list) or not raw_ids or not nuevo:
        return jsonify({'error': 'Se requieren cobranza_ids (lista no vacía) y numero_factura'}), 400
    ids = []
    for x in raw_ids:
        try:
            ids.append(int(x))
        except (TypeError, ValueError):
            return jsonify({'error': 'cobranza_ids debe contener identificadores numéricos'}), 400

    existentes = Cobranza.query.filter(Cobranza.id.in_(ids)).all()
    if len(existentes) != len(set(ids)) or len(existentes) != len(ids):
        return jsonify({'error': 'Alguna cobranza no existe'}), 404

    for c in existentes:
        if c.anulado:
            return jsonify({'error': f'La cobranza {c.id} está anulada'}), 400

    conflict = Cobranza.query.filter(
        Cobranza.numero_factura == nuevo,
        Cobranza.anulado == False,
        ~Cobranza.id.in_(ids),
    ).first()
    if conflict:
        return jsonify({'error': 'El número de factura ya está registrado en otra cobranza'}), 409

    try:
        for c in existentes:
            c.numero_factura = nuevo
        db.session.commit()
    except IntegrityError as ie:
        db.session.rollback()
        return jsonify({
            'error': 'No se pudo actualizar el número (duplicado u otra restricción)',
            'detail': str(getattr(ie, 'orig', ie)),
        }), 409

    return jsonify({'mensaje': 'Número actualizado', 'cobranza_ids': ids, 'numero_factura': nuevo}), 200


@cobranzas_bp.route('/registrar-multiple', methods=['POST'])
@permiso_required('cobranzas', 'agregar')
def registrar_cobranzas_multiples(current_user):
    """POST /api/cobranzas/registrar-multiple - Registra múltiples cuotas (puede incluir pago adelantado)"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': 'No se recibieron datos'}), 400
        
        cuotas_ids = data.get('cuotas_ids')
        cuotas_detalle = data.get('cuotas')
        fecha_cobro = _parse_date(data.get('fecha_cobro'), date.today())
        concepto_base = data.get('concepto') or ''
        # Si cobrador_id es None o "oficina", guardar como None (Oficina)
        cobrador_id_raw = data.get('cobrador_id')
        if cobrador_id_raw is None or cobrador_id_raw == "oficina":
            cobrador_id = None
        else:
            try:
                cobrador_id = int(cobrador_id_raw)
            except (ValueError, TypeError):
                cobrador_id = None
        
        try:
            otros_global = float(data.get('otros_cargos') or 0)
        except (ValueError, TypeError):
            otros_global = 0
        
        try:
            total_cobrar = float(data.get('total_cobrar') or 0)  # Total a cobrar desde el frontend
        except (ValueError, TypeError):
            total_cobrar = 0
        
        try:
            monto_adelantado = float(data.get('monto_adelantado') or 0)  # Monto adelantado opcional
        except (ValueError, TypeError):
            monto_adelantado = 0
        exonerar_interes = bool(data.get('exonerar_interes', False))
        numero_factura_manual = (data.get('numero_factura') or '').strip()
        
        cliente_id = data.get('cliente_id')
        venta_id = data.get('venta_id')

        if monto_adelantado > 0.01 and not venta_id:
            return jsonify({'error': 'venta_id es obligatorio para registrar el pago adelantado'}), 400

        total_cobrado = 0
        total_iva = 0
        total_interes = 0
        recibos = []

        if cuotas_detalle and isinstance(cuotas_detalle, list):
            # Obtener número de factura base (se incrementará para cada cuota si es necesario)
            # Para evitar conflictos de unique, generamos un número base y luego lo incrementamos
            numero_factura_base = numero_factura_manual or _obtener_siguiente_numero_factura()
            
            # Calcular totales primero para determinar proporciones si hay total_cobrar del frontend
            total_calculado_backend = 0
            cuotas_info = []
            
            for idx, cuota_info in enumerate(cuotas_detalle, start=1):
                cuota_id = cuota_info.get('cuota_id')
                cuota = Cuota.query.get(cuota_id)
                if not cuota:
                    continue

                # Sincroniza cuota.total / cuota.saldo con el costo canónico (+mora si aplica)
                # antes de aplicar el pago. Necesario para BD con datos viejos stale.
                _normalizar_cuota_a_costo_canonico(
                    cuota, getattr(cuota, 'venta', None), fecha_cobro, exonerar_interes
                )

                # Obtener los valores a cobrar (lo que realmente se está pagando)
                capital = float(cuota_info.get('capital') if cuota_info.get('capital') is not None else cuota.capital or 0)
                iva = float(cuota_info.get('iva') if cuota_info.get('iva') is not None else cuota.iva or 0)
                
                # Intereses moratorios solo si la fecha de cobro cae en un mes posterior al mes del vencimiento
                # (mismo mes que el vencimiento: no mora). Si no, no se toma interés moratorio desde el payload.
                interes = 0.0
                try:
                    fv = cuota.fecha_vencimiento
                    if fv is not None and isinstance(fv, datetime):
                        fv = fv.date()
                    aplica_mora = (
                        (not exonerar_interes)
                        and fv is not None
                        and fecha_cobro is not None
                        and _cobra_interes_moratorio_mes_posterior(fecha_cobro, fv)
                    )
                    if aplica_mora:
                        venta = cuota.venta
                        if venta and getattr(venta, 'porcentaje_interes', None) is not None:
                            # Capital/IVA base desde el costo canónico de la línea (fuente de verdad):
                            # evita arrastrar IVA sobre interés que pudiera venir incluido en el payload.
                            iva_pct_ln = int(round(float(getattr(venta, 'iva_porcentaje', None) or 5)))
                            costo_base = _costo_linea_cuota_para_calculo(cuota, venta)
                            cap_base, iva_base, _ = _desglose_iva_monto_linea(costo_base, iva_pct_ln)
                            capital = float(cap_base)
                            iva = float(iva_base)
                            base_interes = capital + iva
                            porcentaje_interes = float(venta.porcentaje_interes or 0)
                            # Interés ACUMULATIVO: interés mensual × meses de atraso de esta cuota.
                            meses_atraso = _meses_atraso_calendario(fecha_cobro, fv)
                            interes = base_interes * (porcentaje_interes / 100) * meses_atraso
                            if getattr(venta, 'iva_interes', True):
                                iva += iva_interes_moratorio(interes)
                    else:
                        interes = 0.0
                        venta_ln = cuota.venta
                        if venta_ln is not None:
                            iva_pct_ln = int(round(float(getattr(venta_ln, 'iva_porcentaje', None) or 5)))
                            cap_iv, iva_iv = normalizar_capital_iva_subtotal(capital, iva, iva_pct_ln)
                            capital = float(cap_iv)
                            iva = float(iva_iv)
                except Exception as e:
                    logging.warning(f"Error procesando interés para cuota {cuota.id}: {e}")
                    interes = 0.0
                if exonerar_interes:
                    interes = 0.0
                try:
                    otros_cargos = float(cuota_info.get('otros_cargos') or 0)
                except (ValueError, TypeError):
                    otros_cargos = 0
                
                try:
                    descuento_capital = float(cuota_info.get('descuento_capital') or 0)
                except (ValueError, TypeError):
                    descuento_capital = 0
                
                try:
                    descuento_interes = float(cuota_info.get('descuento_interes') or 0)
                except (ValueError, TypeError):
                    descuento_interes = 0

                # El descuento de interés se ingresa como interés PURO (sin su IVA): el sistema
                # descuenta automáticamente el 10% de IVA correspondiente a ese monto condonado,
                # para no dejar "colgado" el IVA de un interés que se está perdonando. Así el
                # usuario no necesita sumar manualmente interés + su IVA al condonar meses de mora.
                if descuento_interes > 0:
                    venta_desc = getattr(cuota, 'venta', None)
                    if venta_desc is not None and getattr(venta_desc, 'iva_interes', True):
                        iva_descuento_interes = float(iva_interes_moratorio(descuento_interes))
                        iva = max(0.0, iva - iva_descuento_interes)

                # Calcular subtotal (capital + interes + otros - descuentos)
                subtotal = capital + interes + otros_cargos - descuento_capital - descuento_interes
                if subtotal < 0:
                    subtotal = 0
                
                # El total a cobrar es subtotal + IVA (el IVA ya refleja la reducción proporcional
                # cuando hubo descuento de interés)
                total_linea = subtotal + iva
                total_calculado_backend += total_linea
                
                cuotas_info.append({
                    'cuota': cuota,
                    'cuota_info': cuota_info,
                    'capital': capital,
                    'interes': interes,
                    'iva': iva,
                    'otros_cargos': otros_cargos,
                    'descuento_capital': descuento_capital,
                    'descuento_interes': descuento_interes,
                    'subtotal': subtotal,
                    'total_linea': total_linea
                })
            
            # Acumular totales de todas las cuotas
            total_capital_acumulado = 0
            total_interes_acumulado = 0
            total_iva_acumulado = 0
            total_otros_acumulado = 0
            total_descuento_capital_acumulado = 0
            total_descuento_interes_acumulado = 0
            total_subtotal_acumulado = 0
            primera_cuota = None
            
            # Procesar cada cuota para actualizar su estado y saldo
            for idx, info in enumerate(cuotas_info, start=1):
                cuota = info['cuota']
                cuota_info = info['cuota_info']
                capital = info['capital']
                interes = info['interes']
                iva = info['iva']
                otros_cargos = info['otros_cargos']
                descuento_capital = info['descuento_capital']
                descuento_interes = info['descuento_interes']
                subtotal = info['subtotal']
                total_linea = info['total_linea']

                # Guardar la primera cuota para asociarla a la cobranza
                if idx == 1:
                    primera_cuota = cuota

                # Obtener el saldo actual de la cuota (si es None, usar el total original)
                saldo_anterior = cuota.saldo if cuota.saldo is not None else cuota.total
                
                # Lo que se aplica al saldo es el capital + interes + iva (sin descuentos)
                # Los descuentos reducen el monto a cobrar pero no afectan directamente el saldo
                aplicado_al_saldo = capital + interes + iva
                
                # Calcular nuevo saldo restando lo aplicado
                nuevo_saldo = max(0, (saldo_anterior or 0) - aplicado_al_saldo)
                
                # Actualizar el saldo de la cuota
                cuota.saldo = nuevo_saldo
                
                # Si el saldo es 0 o muy cercano a 0 (menor a 0.01), marcar como pagada
                if nuevo_saldo <= 0.01:
                    cuota.estado = 'Pagada'
                    cuota.saldo = 0  # Asegurar que sea exactamente 0
                
                # IMPORTANTE: Si el capital aplicado es igual o mayor al total de la cuota, también marcar como pagada
                # Esto asegura que las cuotas se marquen correctamente incluso con descuentos
                if aplicado_al_saldo >= (cuota.total or 0):
                    cuota.estado = 'Pagada'
                    cuota.saldo = 0

                # Acumular totales para la cobranza única
                total_capital_acumulado += capital
                total_interes_acumulado += interes
                total_iva_acumulado += iva
                total_otros_acumulado += otros_cargos
                total_descuento_capital_acumulado += descuento_capital
                total_descuento_interes_acumulado += descuento_interes
                total_subtotal_acumulado += subtotal
                
                # Agregar la cuota a la sesión para actualizar su estado
                db.session.add(cuota)
            
            # Si hay monto adelantado, aplicarlo a la siguiente cuota pendiente ANTES de crear la cobranza
            proxima_cuota_adelantado = None
            nuevo_saldo_adelantado = None
            capital_original_adelantado = None  # Guardar el capital original para verificación
            if monto_adelantado > 0 and cliente_id and venta_id:
                try:
                    # Buscar la siguiente cuota pendiente de la venta (que no esté en las cuotas ya procesadas)
                    cuotas_procesadas_ids = [info['cuota'].id for info in cuotas_info]
                    max_numero_cuota_procesada = max(
                        [int(getattr(info['cuota'], 'numero_cuota', 0) or 0) for info in cuotas_info] or [0]
                    )
                    cuotas_pendientes = Cuota.query.filter(
                        Cuota.venta_id == venta_id,
                        Cuota.estado.in_(['Pendiente', 'Vencida']),
                        Cuota.id.notin_(cuotas_procesadas_ids),  # Excluir las cuotas ya procesadas
                        db.or_(
                            Cuota.saldo > 0,
                            Cuota.saldo.is_(None)
                        )
                    ).order_by(Cuota.numero_cuota.asc()).all()
                    
                    # Fallback: si no encontró por id.notin_, buscar por número mayor al último procesado
                    if not cuotas_pendientes:
                        cuotas_pendientes = Cuota.query.filter(
                            Cuota.venta_id == venta_id,
                            Cuota.estado.in_(['Pendiente', 'Vencida']),
                            Cuota.numero_cuota > max_numero_cuota_procesada,
                            db.or_(
                                Cuota.saldo > 0,
                                Cuota.saldo.is_(None)
                            )
                        ).order_by(Cuota.numero_cuota.asc()).all()

                    if cuotas_pendientes:
                        proxima_cuota_adelantado = cuotas_pendientes[0]
                        saldo_anterior = proxima_cuota_adelantado.saldo if proxima_cuota_adelantado.saldo is not None else proxima_cuota_adelantado.total
                        
                        # Guardar valores originales antes de modificar
                        capital_original_adelantado = proxima_cuota_adelantado.capital or 0
                        total_original = proxima_cuota_adelantado.total or 0
                        
                        # Validar que el monto adelantado no exceda el saldo de la cuota
                        if monto_adelantado > (saldo_anterior or 0):
                            raise ValueError(f'El monto adelantado ({monto_adelantado:,.2f}) no puede ser mayor al saldo disponible de la cuota (${saldo_anterior:,.2f}).')
                        
                        # IMPORTANTE: Descontar el monto adelantado del TOTAL de la cuota
                        # El total se calcula como: capital + interes + iva
                        # Descontamos el monto adelantado del capital (y por tanto del total)
                        capital_anterior = capital_original_adelantado
                        
                        # Descontar el monto adelantado del capital
                        nuevo_capital = max(0, capital_anterior - monto_adelantado)
                        proxima_cuota_adelantado.capital = nuevo_capital
                        
                        # Recalcular el total: capital + interes + iva (con el capital ya descontado)
                        nuevo_total = nuevo_capital + (proxima_cuota_adelantado.interes or 0) + (proxima_cuota_adelantado.iva or 0)
                        proxima_cuota_adelantado.total = nuevo_total
                        
                        # Aplicar el monto adelantado al saldo de la siguiente cuota
                        nuevo_saldo_adelantado = max(0, (saldo_anterior or 0) - monto_adelantado)
                        proxima_cuota_adelantado.saldo = nuevo_saldo_adelantado
                        
                        # Si el saldo queda en 0, marcar como pagada
                        if nuevo_saldo_adelantado <= 0.01:
                            proxima_cuota_adelantado.estado = 'Pagada'
                            proxima_cuota_adelantado.saldo = 0
                        else:
                            # Si aún tiene saldo, asegurar que el estado sea Pendiente o Vencida
                            if proxima_cuota_adelantado.estado == 'Pagada':
                                # Si estaba pagada pero ahora tiene saldo, cambiar a Pendiente
                                proxima_cuota_adelantado.estado = 'Pendiente'
                        
                        # ACTUALIZAR CONCEPTO DE LA CUOTA PARA REFLEJAR EL ADELANTADO
                        proxima_cuota_adelantado.concepto = f"Pago adelantado aplicado - Cuota {proxima_cuota_adelantado.numero_cuota}"
                        # Marcar la cuota como modificada para que SQLAlchemy la actualice
                        from sqlalchemy.orm.attributes import flag_modified
                        flag_modified(proxima_cuota_adelantado, 'capital')
                        flag_modified(proxima_cuota_adelantado, 'total')
                        flag_modified(proxima_cuota_adelantado, 'saldo')
                        flag_modified(proxima_cuota_adelantado, 'estado')
                        flag_modified(proxima_cuota_adelantado, 'concepto')
                        db.session.add(proxima_cuota_adelantado)
                        
                        # Hacer flush para asegurar que los cambios se guarden antes del commit
                        db.session.flush()
                        
                        # Refrescar la cuota desde la base de datos para verificar que se guardó
                        db.session.refresh(proxima_cuota_adelantado)
                    else:
                        db.session.rollback()
                        return jsonify({
                            'error': 'No hay una siguiente cuota pendiente disponible para aplicar el pago adelantado'
                        }), 400
                except Exception as e:
                    db.session.rollback()
                    return jsonify({'error': f'Error al aplicar pago adelantado: {str(e)}'}), 500

            # Desglose para anular: misma lógica que el descuento por línea (capital + interés + IVA)
            desglose_json = None
            if cuotas_info:
                lineas_des = []
                for info in cuotas_info:
                    cobj = info['cuota']
                    aplicado = (info['capital'] or 0) + (info['interes'] or 0) + (info['iva'] or 0)
                    lineas_des.append({
                        'cuota_id': cobj.id,
                        'aplicado_al_saldo': round(float(aplicado), 2),
                        'capital': round(float(info['capital']), 2),
                        'interes': round(float(info['interes']), 2),
                        'iva': round(float(info['iva']), 2),
                    })
                desglose_dict = {'lineas': lineas_des}
                if monto_adelantado and monto_adelantado > 0.01 and proxima_cuota_adelantado:
                    desglose_dict['adelantado'] = {
                        'cuota_id': proxima_cuota_adelantado.id,
                        'monto': round(float(monto_adelantado), 2),
                    }
                desglose_json = json.dumps(desglose_dict, ensure_ascii=False)

            # Crear UNA SOLA cobranza con el total acumulado de todas las cuotas + monto adelantado
            if primera_cuota:
                numero_recibo = _generar_numero_recibo()
                numero_factura = numero_factura_base
                
                # Total cobrado: siempre desde líneas + adelanto (el front a veces enviaba total_cobrar sin adelanto).
                total_cobrado_calculado = total_subtotal_acumulado + total_iva_acumulado + monto_adelantado
                if total_cobrar > 0:
                    tc = float(total_cobrar)
                    # Compatibilidad: si el cliente envía total sin adelanto, no quedar corto en caja
                    if monto_adelantado > 0.01 and tc + 0.02 < total_cobrado_calculado:
                        total_cobrado_final = total_cobrado_calculado
                    else:
                        total_cobrado_final = tc
                else:
                    total_cobrado_final = total_cobrado_calculado
                
                # Actualizar concepto si hay monto adelantado
                concepto_final = concepto_base
                if monto_adelantado > 0 and proxima_cuota_adelantado:
                    concepto_final = f"{concepto_base} - Incluye pago adelantado de Cuota {proxima_cuota_adelantado.numero_cuota}"

                concepto_final = _asegurar_sufijo_concepto_cobro(concepto_final)
                
                # Calcular otros_cargos: incluir el monto adelantado si existe
                # IMPORTANTE: Si hay monto adelantado, lo guardamos en otros_cargos
                # Si también hay otros_cargos reales, se suman ambos
                # En get_cobranzas, si el concepto menciona adelantado, asumimos que otros_cargos contiene el adelantado
                # (esto funciona si no hay otros cargos reales, o si el adelantado se suma a otros_cargos)
                otros_cargos_final = total_otros_acumulado + monto_adelantado
                
                # Crear la cobranza única con todos los totales acumulados + monto adelantado
                # (El nuevo_saldo se calculará después de hacer flush de todas las cuotas)
                cobranza = Cobranza(
                    numero_recibo=numero_recibo,
                    numero_factura=numero_factura,
                    cuota_id=primera_cuota.id,  # Asociar a la primera cuota
                    venta_id=venta_id,
                    tipo_cobranza='cuota',
                    fecha_cobro=fecha_cobro,
                    cobrador_id=cobrador_id,
                    concepto=concepto_final,  # El concepto incluye todas las cuotas y el adelantado si existe
                    importe_cuota=total_capital_acumulado + monto_adelantado,  # Capital total cobrado + adelantado
                    iva_cobrado=total_iva_acumulado,  # IVA total cobrado (el adelantado no tiene IVA)
                    interes_cobrado=total_interes_acumulado,  # Interés total cobrado
                    otros_cargos=otros_cargos_final,  # Otros cargos totales + monto adelantado
                    descuento_capital=total_descuento_capital_acumulado,  # Descuento en capital total
                    descuento_interes=total_descuento_interes_acumulado,  # Descuento en interés total
                    subtotal=total_subtotal_acumulado + monto_adelantado,  # Subtotal total (antes de IVA) + adelantado
                    total_cobrado=total_cobrado_final,  # TOTAL PAGADO (todas las cuotas + adelantado)
                    nuevo_saldo=0,  # Se calculará después
                    desglose_cuotas_json=desglose_json,
                )
                
                db.session.add(cobranza)
                db.session.flush()
                
                # Calcular el nuevo saldo total DESPUÉS de actualizar todas las cuotas
                # Sumar los saldos de todas las cuotas pendientes de la venta
                nuevo_saldo_total = 0
                if venta_id:
                    from models import Venta
                    venta = Venta.query.get(venta_id)
                    if venta:
                        # Obtener todas las cuotas de la venta y sumar sus saldos
                        # Usar refresh para asegurar que tenemos los datos actualizados
                        todas_las_cuotas = Cuota.query.filter_by(venta_id=venta_id).all()
                        for cuota in todas_las_cuotas:
                            # Refrescar la cuota para obtener el estado más reciente
                            db.session.refresh(cuota)
                            if cuota.estado in ['Pendiente', 'Vencida']:
                                saldo_cuota = cuota.saldo if cuota.saldo is not None else cuota.total
                                nuevo_saldo_total += (saldo_cuota or 0)
                
                # Actualizar el nuevo_saldo de la cobranza con el valor calculado
                cobranza.nuevo_saldo = nuevo_saldo_total
                db.session.add(cobranza)
                db.session.flush()
                
                recibos.append(cobranza.to_dict())
                total_cobrado = total_cobrado_final
                total_iva = total_iva_acumulado
                total_interes = total_interes_acumulado
                
                # Hacer commit de todos los cambios
                try:
                    db.session.commit()
                    
                    # Después del commit, verificar que la cuota adelantada se actualizó correctamente
                    if monto_adelantado > 0 and proxima_cuota_adelantado and nuevo_saldo_adelantado is not None:
                        try:
                            # Obtener la cuota fresca desde la base de datos para verificar
                            cuota_verificacion = Cuota.query.get(proxima_cuota_adelantado.id)
                            if cuota_verificacion:
                                # Verificar que el total y el saldo se hayan actualizado correctamente
                                total_actual = cuota_verificacion.total or 0
                                saldo_actual = cuota_verificacion.saldo if cuota_verificacion.saldo is not None else cuota_verificacion.total
                                saldo_esperado = nuevo_saldo_adelantado if nuevo_saldo_adelantado > 0.01 else 0
                                
                                # Calcular el total esperado (capital - monto_adelantado + interes + iva)
                                # Usar el capital original guardado antes de la modificación
                                if capital_original_adelantado is not None:
                                    capital_esperado = max(0, capital_original_adelantado - monto_adelantado)
                                    total_esperado = capital_esperado + (cuota_verificacion.interes or 0) + (cuota_verificacion.iva or 0)
                                else:
                                    # Si no tenemos el capital original, calcular desde el capital actual
                                    capital_actual_verificacion = cuota_verificacion.capital or 0
                                    capital_esperado = max(0, capital_actual_verificacion)
                                    total_esperado = capital_esperado + (cuota_verificacion.interes or 0) + (cuota_verificacion.iva or 0)
                                
                                # Si el total o el saldo no coinciden, forzar la actualización
                                if abs(total_actual - total_esperado) > 0.01 or abs((saldo_actual or 0) - saldo_esperado) > 0.01:
                                    cuota_verificacion.capital = capital_esperado
                                    cuota_verificacion.total = total_esperado
                                    cuota_verificacion.saldo = saldo_esperado
                                    if saldo_esperado <= 0.01:
                                        cuota_verificacion.estado = 'Pagada'
                                        cuota_verificacion.saldo = 0
                                    db.session.add(cuota_verificacion)
                                    db.session.commit()
                        except Exception as e:
                            # Si falla la verificación, no es crítico, solo loguear
                            logging.warning(f"Error verificando cuota adelantada: {e}")
                except Exception as e:
                    db.session.rollback()
                    logging.error(f"Error al guardar las cobranzas: {e}", exc_info=True)
                    return jsonify({'error': f'Error al guardar las cobranzas: {str(e)}'}), 500

                # El total final ya incluye el monto adelantado si se procesó
                total_final = total_cobrado

                return jsonify({
                    'recibos': recibos,
                    'resumen': {
                        'cantidad': len(recibos),
                        'total_cobrado': total_final,
                        'total_iva': total_iva,
                        'total_interes': total_interes,
                        'monto_adelantado': monto_adelantado if monto_adelantado > 0 else 0
                    }
                }), 201

        # Compatibilidad hacia atrás (solo lista de IDs) - Este código nunca se ejecutará porque hay un return arriba
        # Se mantiene por si se necesita en el futuro
        cuotas_ids = cuotas_ids or []
        
        for i, cuota_id in enumerate(cuotas_ids):
            try:
                cuota = Cuota.query.get(cuota_id)
                if not cuota:
                    continue
                
                numero_recibo = f"RCP-{date.today().strftime('%Y%m%d')}-{i+1}"
                cobranza = Cobranza(
                    numero_recibo=numero_recibo,
                    cuota_id=cuota_id,
                    fecha_cobro=fecha_cobro,
                    cobrador_id=cobrador_id,
                    concepto=_asegurar_sufijo_concepto_cobro(concepto_base),
                    importe_cuota=cuota.capital or 0,
                    iva_cobrado=cuota.iva or 0,
                    interes_cobrado=cuota.interes or 0,
                    otros_cargos=otros_global
                )
                
                cobranza.subtotal = (cuota.capital or 0) + (cuota.interes or 0) + otros_global
                cobranza.total_cobrado = cobranza.subtotal + (cuota.iva or 0)
                cuota.estado = 'Pagada'
                cuota.saldo = 0
                
                db.session.add(cobranza)
                
                total_cobrado += cobranza.total_cobrado
                total_iva += cobranza.iva_cobrado
                total_interes += cobranza.interes_cobrado
                recibos.append(cobranza.to_dict())
            except Exception as e:
                logging.error(f"Error procesando cuota {cuota_id}: {e}", exc_info=True)
                continue
        
        try:
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            logging.error(f"Error al guardar cobranzas (compatibilidad): {e}", exc_info=True)
            return jsonify({'error': f'Error al guardar las cobranzas: {str(e)}'}), 500
        
        return jsonify({
            'recibos': recibos,
            'resumen': {
                'cantidad': len(recibos),
                'total_cobrado': total_cobrado,
                'total_iva': total_iva,
                'total_interes': total_interes
            }
        }), 201
    except Exception as e:
        db.session.rollback()
        logging.error(f"Error crítico en registrar_cobranzas_multiples: {e}", exc_info=True)
        return jsonify({'error': f'Error al procesar la solicitud: {str(e)}'}), 500

@cobranzas_bp.route('/pago-adelantado', methods=['POST'])
@permiso_required('cobranzas', 'agregar')
def registrar_pago_adelantado(current_user):
    """POST /api/cobranzas/pago-adelantado - Registra un pago adelantado que se descuenta de próximas cuotas"""
    data = request.get_json()
    
    cliente_id = data.get('cliente_id')
    monto_adelantado = data.get('monto_adelantado', 0)
    concepto = data.get('concepto') or 'Pago adelantado'
    # Si cobrador_id es None o "oficina", guardar como None (Oficina)
    cobrador_id_raw = data.get('cobrador_id')
    if cobrador_id_raw is None or cobrador_id_raw == "oficina":
        cobrador_id = None
    else:
        try:
            cobrador_id = int(cobrador_id_raw)
        except (ValueError, TypeError):
            cobrador_id = None
    
    if not cliente_id or monto_adelantado <= 0:
        return jsonify({'error': 'Cliente y monto adelantado son requeridos'}), 400
    
    fecha_cobro = _parse_date(data.get("fecha_cobro"), date.today())
    
    # Buscar todas las cuotas pendientes del cliente para calcular el nuevo saldo total
    # Filtrar por estado Y por saldo > 0 (o saldo es None, que significa que no se ha pagado nada)
    cuotas_pendientes = Cuota.query.join(Venta).filter(
        Venta.cliente_id == cliente_id,
        Cuota.estado.in_(['Pendiente', 'Vencida']),
        db.or_(
            Cuota.saldo > 0,
            Cuota.saldo.is_(None)
        )
    ).order_by(Cuota.fecha_vencimiento.asc()).all()
    
    if not cuotas_pendientes:
        return jsonify({'error': 'No hay cuotas pendientes para este cliente'}), 404
    
    # Calcular el nuevo saldo total (suma de todos los saldos pendientes de cuotas)
    saldo_total_cuotas = sum(
        (c.saldo if c.saldo is not None else c.total) or 0 
        for c in cuotas_pendientes
    )
    
    # Validar que el monto adelantado no sea mayor al nuevo saldo total
    if monto_adelantado > saldo_total_cuotas:
        return jsonify({'error': f'El monto adelantado no puede ser mayor al nuevo saldo disponible (${saldo_total_cuotas:,.2f})'}), 400
    
    # Obtener la próxima cuota para aplicar el pago
    proxima_cuota = cuotas_pendientes[0]
    
    # Obtener el saldo actual de la cuota (si es None, usar el total original)
    saldo_anterior_cuota = proxima_cuota.saldo if proxima_cuota.saldo is not None else proxima_cuota.total
    
    # Validar que el monto adelantado no sea mayor al saldo disponible de la cuota
    if monto_adelantado > (saldo_anterior_cuota or 0):
        return jsonify({'error': f'El monto adelantado no puede ser mayor al saldo disponible de la cuota (${saldo_anterior_cuota:,.2f})'}), 400
    
    # Obtener número de factura único
    numero_factura = _obtener_siguiente_numero_factura()
    
    # Generar número de recibo único (usar función que garantiza unicidad)
    numero_recibo = data.get('numero_recibo') or _generar_numero_recibo("ADEL")
    
    # Obtener total_cobrar del frontend si está disponible
    total_cobrar_adelantado = float(data.get('total_cobrar') or monto_adelantado)
    
    # Calcular nuevo saldo de la cuota (asegurar que no sea negativo)
    # El pago adelantado reduce el saldo, pero NO modifica el capital ni el total original
    nuevo_saldo_cuota = max(0, (saldo_anterior_cuota or 0) - monto_adelantado)
    
    concepto_guardado = _asegurar_sufijo_concepto_cobro(f"{concepto} - Cuota {proxima_cuota.numero_cuota}")
    
    # Crear cobranza con el pago adelantado
    # El pago adelantado se registra como un pago que reduce el saldo
    cobranza = Cobranza(
        numero_recibo=numero_recibo,  # Mantener por compatibilidad
        numero_factura=numero_factura,  # Nuevo campo: número de factura secuencial
        cuota_id=proxima_cuota.id,
        venta_id=proxima_cuota.venta_id,
        tipo_cobranza='cuota',
        fecha_cobro=fecha_cobro,
        cobrador_id=cobrador_id,
        concepto=concepto_guardado,
        importe_cuota=monto_adelantado,  # El monto adelantado se aplica al capital (se guarda así para registro)
        iva_cobrado=0,  # No hay IVA en el pago adelantado
        interes_cobrado=0,  # No hay interés en el pago adelantado
        otros_cargos=0,
        descuento_capital=0,  # No es un descuento, es un pago adelantado
        descuento_interes=0,
        subtotal=monto_adelantado,  # El subtotal es el monto adelantado
        total_cobrado=total_cobrar_adelantado,  # El total cobrado es el monto desde frontend (totalCobrar)
        nuevo_saldo=nuevo_saldo_cuota  # Nuevo saldo después del pago adelantado
    )
    
    # Actualizar SOLO el saldo de la cuota (NO modificar capital ni total)
    # El capital y total originales se mantienen para referencia
    proxima_cuota.saldo = nuevo_saldo_cuota
    
    # Si el saldo es 0 o muy cercano a 0, marcar como pagada
    if nuevo_saldo_cuota <= 0.01:
        proxima_cuota.estado = 'Pagada'
        proxima_cuota.saldo = 0
    
    # Si el pago adelantado cubre toda la cuota, marcarla como pagada
    saldo_restante = monto_adelantado

    if proxima_cuota.total:
        if monto_adelantado >= (saldo_anterior_cuota or 0):
            proxima_cuota.estado = 'Pagada'
            proxima_cuota.saldo = 0
        saldo_restante = max(0, monto_adelantado - (saldo_anterior_cuota or 0))

    # Guardar la cobranza y actualizar la cuota
    db.session.add(cobranza)
    db.session.add(proxima_cuota)
    
    # Si sobra dinero, aplicar secuencialmente a las siguientes cuotas
    if saldo_restante > 0:
        siguientes_cuotas = Cuota.query.join(Venta).filter(
            Venta.cliente_id == cliente_id,
            Cuota.estado.in_(['Pendiente', 'Vencida']),
            Cuota.id != proxima_cuota.id,
            db.or_(
                Cuota.saldo > 0,
                Cuota.saldo.is_(None)
            )
        ).order_by(Cuota.fecha_vencimiento.asc()).all()

        for cuota in siguientes_cuotas:
            if saldo_restante <= 0:
                break
            cuota_saldo = cuota.saldo if cuota.saldo is not None else cuota.total
            if cuota_saldo is None or cuota_saldo <= 0:
                continue
            if saldo_restante >= cuota_saldo:
                cuota.saldo = 0
                cuota.estado = 'Pagada'
                saldo_restante -= cuota_saldo
            else:
                cuota.saldo = cuota_saldo - saldo_restante
                saldo_restante = 0
            db.session.add(cuota)
    
    # Hacer commit de todos los cambios
    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Error al guardar el pago adelantado: {str(e)}'}), 500
    
    return jsonify({
        'mensaje': 'Pago adelantado registrado exitosamente',
        'cobranza': cobranza.to_dict(),
        'cuota_afectada': proxima_cuota.to_dict(),
        'monto_aplicado': monto_adelantado,
        'nuevo_saldo': cobranza.nuevo_saldo
    }), 201

def _restaurar_saldo_cuota_tras_anulacion(cuota, monto_a_reintegrar):
    """
    Reintegra al saldo de la cuota lo que se había descontado al registrar el cobro.
    Debe coincidir con la lógica de descuento en registrar (una cuota) o en registrar-multiple (por línea).
    """
    if not cuota or (monto_a_reintegrar or 0) <= 0:
        return
    saldo_actual = cuota.saldo if cuota.saldo is not None else (cuota.total or 0)
    nuevo_saldo_restaurado = (saldo_actual or 0) + float(monto_a_reintegrar)
    saldo_final = min(nuevo_saldo_restaurado, cuota.total or 0)
    cuota.saldo = saldo_final
    if saldo_final > 0.01:
        cuota.estado = 'Pendiente'


def _revertir_adelantado_en_cuota(cuota_id, monto):
    """Revierte el pago adelantado aplicado a la siguiente cuota en registrar-multiple."""
    if not cuota_id or (monto or 0) <= 0.01:
        return
    cuota = Cuota.query.get(cuota_id)
    if not cuota:
        return
    monto = float(monto)
    cuota.capital = (cuota.capital or 0) + monto
    cuota.total = (cuota.capital or 0) + (cuota.interes or 0) + (cuota.iva or 0)
    saldo_actual = cuota.saldo if cuota.saldo is not None else 0
    nuevo_saldo = (saldo_actual or 0) + monto
    nuevo_saldo = min(nuevo_saldo, cuota.total or 0)
    cuota.saldo = nuevo_saldo
    if nuevo_saldo > 0.01:
        cuota.estado = 'Pendiente'
    else:
        cuota.estado = 'Pagada'
        cuota.saldo = 0


def _inferir_tipo_cobranza_anular(cobranza):
    """Misma lógica que Cobranza.inferir_tipo_cobranza (sin depender de instancia si hace falta)."""
    if hasattr(cobranza, 'inferir_tipo_cobranza'):
        return cobranza.inferir_tipo_cobranza()
    t = getattr(cobranza, 'tipo_cobranza', None)
    if t is not None and str(t).strip() != '':
        return str(t).strip().lower()
    if cobranza.cuota_id:
        return 'cuota'
    con = (cobranza.concepto or '').lower()
    if 'refuerzo' in con:
        return 'refuerzo'
    if 'entrega' in con:
        return 'entrega'
    return 'cuota'


@cobranzas_bp.route('/<int:cobranza_id>/anular', methods=['POST'])
@permiso_required('cobranzas', 'editar')
def anular_cobranza(current_user, cobranza_id):
    """POST /api/cobranzas/<cobranza_id>/anular - Anula cobranza: restaura cuota o revierte entrega/refuerzo (sin fila cuota)."""
    cobranza = Cobranza.query.get(cobranza_id)
    
    if not cobranza:
        return jsonify({'error': 'Cobranza no encontrada'}), 404
    
    if cobranza.anulado:
        return jsonify({'error': 'Esta cobranza ya está anulada'}), 400
    
    # Verificar si la cobranza está asociada a un cierre de caja
    if cobranza.cierre_caja_id:
        return jsonify({'error': 'No se puede anular una cobranza que ya está cerrada en una planilla'}), 400
    
    tipo = _inferir_tipo_cobranza_anular(cobranza)

    try:
        # Entrega / refuerzo: no hay cuota; al anular se marca la cobranza y el plan vuelve a considerar ese ítem pendiente
        if tipo in ('entrega', 'refuerzo', 'contado') and not cobranza.cuota_id:
            if not cobranza.venta_id:
                return jsonify({'error': 'Cobranza de entrega/refuerzo sin venta asociada'}), 400
            cobranza.anulado = True
            cobranza.fecha_anulacion = datetime.utcnow()
            cobranza.usuario_anula_id = current_user.id
            ns = _saldo_pendiente_operacion_venta(cobranza.venta_id)
            if ns is not None:
                cobranza.nuevo_saldo = ns
            db.session.add(cobranza)
            db.session.commit()
            return jsonify({
                'mensaje': 'Cobranza anulada exitosamente',
                'cobranza': cobranza.to_dict(),
                'cuota_restaurada': None,
            }), 200

        # Cuota: restaurar saldo según cómo se registró el cobro
        cuota = cobranza.cuota
        if not cuota:
            return jsonify({'error': 'Cuota asociada no encontrada'}), 404

        desglose_raw = getattr(cobranza, 'desglose_cuotas_json', None)
        if desglose_raw and str(desglose_raw).strip():
            # Cobranza de registrar-multiple: restaurar cada cuota del desglose + revertir adelantado
            try:
                desglose = json.loads(desglose_raw)
            except (json.JSONDecodeError, TypeError) as e:
                return jsonify({'error': f'Desglose de cobranza inválido: {e}'}), 400
            lineas = desglose.get('lineas') or []
            cuotas_tocadas = []
            for ln in lineas:
                cid = ln.get('cuota_id')
                aplicado = float(ln.get('aplicado_al_saldo') or 0)
                if not cid or aplicado <= 0:
                    continue
                c = Cuota.query.get(int(cid))
                if not c:
                    continue
                _restaurar_saldo_cuota_tras_anulacion(c, aplicado)
                db.session.add(c)
                cuotas_tocadas.append(c)
            ad = desglose.get('adelantado')
            if ad and ad.get('cuota_id') and float(ad.get('monto') or 0) > 0:
                _revertir_adelantado_en_cuota(int(ad['cuota_id']), float(ad['monto']))
            if not cuotas_tocadas and not (ad and ad.get('cuota_id')):
                return jsonify({'error': 'Desglose sin líneas válidas para restaurar'}), 400
        else:
            # Cobranza simple (POST /cobranzas): solo se restó importe_cuota del saldo de la cuota (ver crear cobranza).
            # No sumar interés/IVA al saldo de cuota: no se descontaron de cuota.saldo al pagar.
            monto_aplicado = float(cobranza.importe_cuota or 0)
            _restaurar_saldo_cuota_tras_anulacion(cuota, monto_aplicado)
            db.session.add(cuota)
            cuotas_tocadas = [cuota]

        # Marcar la cobranza como anulada
        cobranza.anulado = True
        cobranza.fecha_anulacion = datetime.utcnow()
        cobranza.usuario_anula_id = current_user.id
        venta_id_ref = _resolver_venta_id_desde_cobranza(cobranza)
        if venta_id_ref:
            ns = _saldo_pendiente_operacion_venta(venta_id_ref)
            if ns is not None:
                cobranza.nuevo_saldo = ns

        db.session.add(cobranza)
        db.session.commit()

        primera = cuotas_tocadas[0] if cuotas_tocadas else cuota
        return jsonify({
            'mensaje': 'Cobranza anulada exitosamente',
            'cobranza': cobranza.to_dict(),
            'cuota_restaurada': primera.to_dict() if primera else None,
            'cuotas_restauradas_ids': [c.id for c in cuotas_tocadas] if cuotas_tocadas else [],
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Error al anular la cobranza: {str(e)}'}), 500
