# -*- coding: utf-8 -*-
"""IVA sobre líneas con regla 70/30 (exenta / gravada con IVA en el 30 %).

- Alícuota 5 %: IVA = (30 % del monto) / 21 (IVA incluido en la fracción gravada).
- Alícuota 10 %: IVA = (30 % del monto) / 11 (mismo criterio).
- Sobre interés moratorio (aparte): IVA = interés / 10 (10 % que se suma al cobrar; no usa /11).
"""


def iva_linea_70_30(monto_total, iva_porcentaje_entero):
    """
    :param monto_total: importe total de la línea (float).
    :param iva_porcentaje_entero: 5 o 10 (entero, como en Venta.iva_porcentaje).
    :return: IVA en la misma unidad que monto_total.
    """
    try:
        m = float(monto_total or 0)
    except (TypeError, ValueError):
        return 0.0
    if m <= 0:
        return 0.0
    G = m * 0.30
    try:
        pct = int(round(float(iva_porcentaje_entero if iva_porcentaje_entero is not None else 5)))
    except (TypeError, ValueError):
        pct = 5
    if pct == 5:
        return G / 21.0
    if pct == 10:
        return G / 11.0
    return G * (pct / 100.0)


def iva_interes_moratorio(interes):
    """IVA 10 % sobre el interés moratorio: interés / 10 (se suma al total a cobrar)."""
    try:
        x = float(interes or 0)
    except (TypeError, ValueError):
        return 0.0
    if x <= 0:
        return 0.0
    return x / 10.0


def iva_linea_70_30_int_guaranies(monto_total, iva_porcentaje_entero):
    """Redondeo entero (guaraníes) para desglose compatible con _desglose_iva_monto_linea."""
    try:
        m = int(round(float(monto_total or 0)))
    except (TypeError, ValueError):
        m = 0
    if m <= 0:
        return 0
    G = m * 0.30
    try:
        pct = int(round(float(iva_porcentaje_entero if iva_porcentaje_entero is not None else 5)))
    except (TypeError, ValueError):
        pct = 5
    if pct == 5:
        return int(round(G / 21.0))
    if pct == 10:
        return int(round(G / 11.0))
    return int(round(G * (pct / 100.0)))


def normalizar_capital_iva_subtotal(capital, iva, iva_porcentaje_entero):
    """
    A partir del subtotal guardado (capital + iva de la línea de cuota), reexpresa capital e IVA base
    con la misma regla que el plan de pagos (G/21, G/11). Coherente con el frontend que normaliza BD antigua.
    """
    try:
        cap = float(capital or 0)
        iv = float(iva or 0)
    except (TypeError, ValueError):
        return 0.0, 0.0
    try:
        sub = int(round(cap + iv))
    except (TypeError, ValueError):
        return cap, iv
    if sub <= 0:
        return cap, iv
    iv_n = float(iva_linea_70_30_int_guaranies(sub, iva_porcentaje_entero))
    cap_n = float(sub) - iv_n
    return cap_n, iv_n
