/**
 * IVA sobre líneas con regla 70/30 (30 % gravada con IVA incluido en el precio).
 * 5 %: IVA = G / 21. 10 %: IVA = G / 11. Otros %: G × (pct/100).
 */
export function ivaDesdeMontoLinea70_30(montoTotal: number, ivaPorcentaje: number): number {
  const m = Number(montoTotal)
  if (!Number.isFinite(m) || m <= 0) return 0
  const G = m * 0.3
  const pct = Math.round(Number(ivaPorcentaje) || 5)
  if (pct === 5) return G / 21
  if (pct === 10) return G / 11
  return G * (pct / 100)
}

/** IVA 10 % sobre interés moratorio (se suma al cobrar). Único caso: interés / 10. */
export function ivaDesdeInteresMoratorio(interes: number): number {
  const i = Number(interes)
  if (!Number.isFinite(i) || i <= 0) return 0
  return i / 10
}

/** Monto persistido por una cobranza (`Cobranza.to_dict()` del backend), fuente de verdad para facturar. */
export type FuenteMontoCobranza = {
  importe_cuota?: number | null
  iva_cobrado?: number | null
  interes_cobrado?: number | null
  total_cobrado?: number | null
  subtotal?: number | null
}

export type DesgloseFacturaCobranza = {
  /** Total realmente cobrado (capital + interés + IVA, neto de otros_cargos/descuentos si los hubo). */
  total: number
  /** 70 % del capital (con su IVA incluido); el interés NUNCA es exenta. */
  exentas: number
  /** 30 % del capital CON su IVA incluido (no la base neta sin IVA), cuando la venta factura al 5 %. */
  gravada5: number
  /**
   * 30 % del capital con su IVA incluido (si la venta factura al 10 %) + interés moratorio con
   * su IVA sumado aparte (siempre al 10 %): `interés + IVA(interés)`.
   */
  gravada10: number
  /** IVA al 5 % (solo capital, cuando la venta factura al 5 %). */
  iva5: number
  /** IVA al 10 %: capital (si la venta factura al 10 %) + interés moratorio (siempre al 10 %, aparte). */
  iva10: number
}

/**
 * Arma el desglose Exenta / Gravada 5% / Gravada 10% / IVA del ítem único de la factura de una
 * cobranza, a partir de los montos REALMENTE persistidos por el backend (`importe_cuota`,
 * `iva_cobrado`, `interes_cobrado`), en vez de recalcular un 70/30 sobre el total combinado.
 *
 * Clave: el interés moratorio tributa SIEMPRE al 10 % adicional (no forma parte del 70/30 del
 * capital, que puede facturar al 5 % o al 10 % según la venta). Si hubo `otros_cargos` o
 * descuentos que modifiquen el neto cobrado, el desglose se escala proporcionalmente para que
 * `exentas + gravada5 + gravada10` siga cuadrando con el total realmente cobrado (el IVA ya
 * queda incluido dentro de `gravada5`/`gravada10`, no se suma aparte).
 *
 * `gravada5`/`gravada10` se calculan directo desde `capitalConIva` (= capital + IVA persistidos,
 * que por construcción reconstruyen el total exacto de la cuota) y NO multiplicando `iva5`/`iva10`
 * por 21/11: como los montos persistidos ya vienen redondeados a guaraníes enteros, derivar la
 * gravada desde el IVA ya redondeado amplifica ese redondeo ×21/×11 (p. ej. Gs. 162.500 mostraba
 * Gs. 162.498 por una diferencia de apenas Gs. 0,1 en el IVA antes de redondear).
 */
export function desgloseFacturaDesdeCobranzas(
  fuentes: FuenteMontoCobranza[],
  pctIvaVenta: number,
  ivaInteresActivo: boolean,
): DesgloseFacturaCobranza {
  let capitalTotal = 0
  let ivaTotalPersistido = 0
  let interesTotal = 0
  let totalCobradoNeto = 0
  for (const f of fuentes || []) {
    capitalTotal += Number(f?.importe_cuota) || 0
    ivaTotalPersistido += Number(f?.iva_cobrado) || 0
    interesTotal += Number(f?.interes_cobrado) || 0
    totalCobradoNeto +=
      Number(f?.total_cobrado) || (Number(f?.subtotal) || 0) + (Number(f?.iva_cobrado) || 0)
  }

  const pctIva = Math.round(Number(pctIvaVenta) || 5)
  const ivaInteresTotal = ivaInteresActivo && interesTotal > 0 ? ivaDesdeInteresMoratorio(interesTotal) : 0
  const ivaBaseCapital = Math.max(0, ivaTotalPersistido - ivaInteresTotal)
  const capitalConIva = capitalTotal + ivaBaseCapital
  const totalFacturaBruto = capitalTotal + interesTotal + ivaTotalPersistido
  const factorAjusteNeto =
    totalFacturaBruto > 0 && totalCobradoNeto > 0 ? totalCobradoNeto / totalFacturaBruto : 1
  const total = totalCobradoNeto > 0 ? totalCobradoNeto : totalFacturaBruto

  const iva5 = (pctIva === 5 ? ivaBaseCapital : 0) * factorAjusteNeto
  const iva10 = (pctIva === 10 ? ivaBaseCapital + ivaInteresTotal : ivaInteresTotal) * factorAjusteNeto
  const exentas = capitalConIva * 0.7 * factorAjusteNeto
  const gravadaCapital = capitalConIva * 0.3 * factorAjusteNeto
  const gravadaInteresGross = (interesTotal + ivaInteresTotal) * factorAjusteNeto
  const gravada5 = pctIva === 5 ? gravadaCapital : 0
  const gravada10 = (pctIva === 10 ? gravadaCapital : 0) + gravadaInteresGross

  return { total, exentas, gravada5, gravada10, iva5, iva10 }
}
