# -*- coding: utf-8 -*-
"""Cálculo de meses de atraso para el interés moratorio acumulativo.

Regla de negocio: el interés moratorio se acumula por cada mes calendario de atraso.
Si una cuota vence en 12/2025 y se cobra en 10/2026, el atraso es de 10 meses y el
interés mensual configurado se multiplica por 10. Pagar dentro del mismo mes calendario
que el vencimiento (o antes) no genera mora.
"""

from datetime import datetime


def meses_atraso_calendario(fecha_cobro, fecha_referencia):
    """
    Cantidad de meses calendario de atraso entre `fecha_referencia` (vencimiento / entrega /
    refuerzo) y `fecha_cobro`. Devuelve 0 si el cobro cae en el mismo mes o uno anterior.
    """
    if fecha_cobro is None or fecha_referencia is None:
        return 0
    fc = fecha_cobro.date() if isinstance(fecha_cobro, datetime) else fecha_cobro
    fr = fecha_referencia.date() if isinstance(fecha_referencia, datetime) else fecha_referencia
    meses = (fc.year - fr.year) * 12 + (fc.month - fr.month)
    return meses if meses > 0 else 0
