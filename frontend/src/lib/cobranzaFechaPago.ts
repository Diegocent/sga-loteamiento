import { ivaDesdeInteresMoratorio, ivaDesdeMontoLinea70_30 } from "@/lib/ivaCuotas"

/** Devuelve YYYY-MM-DD o null (acepta ISO, inicio de string, o dd/mm/yyyy). */
export function parseFechaIsoODdmmyyyy(value: unknown): string | null {
  if (value == null) return null
  const s = String(value).trim()
  if (!s) return null
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) {
    const d = m[1].padStart(2, "0")
    const mo = m[2].padStart(2, "0")
    return `${m[3]}-${mo}-${d}`
  }
  return null
}

/**
 * Cantidad de meses calendario de atraso entre el vencimiento y el cobro (alineado al backend).
 * 0 si el cobro cae en el mismo mes calendario que el vencimiento o antes.
 * El interés moratorio ACUMULATIVO multiplica el interés mensual por esta cantidad.
 */
export function mesesAtrasoPorFechas(
  fechaPagoIso: string | null | undefined,
  fechaVencIso: string | null,
): number {
  if (!fechaPagoIso || !fechaVencIso) return 0
  const fp = fechaPagoIso.split("T")[0]
  const fv = fechaVencIso.split("T")[0]
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fp) || !/^\d{4}-\d{2}-\d{2}$/.test(fv)) return 0
  const [py, pm] = fp.split("-").map(Number)
  const [vy, vm] = fv.split("-").map(Number)
  const meses = (py - vy) * 12 + (pm - vm)
  return meses > 0 ? meses : 0
}

/** Mora si el cobro cae en un mes calendario posterior al mes del vencimiento (alineado al backend). */
export function aplicaMoraPorFechas(fechaPagoIso: string | null | undefined, fechaVencIso: string | null): boolean {
  return mesesAtrasoPorFechas(fechaPagoIso, fechaVencIso) > 0
}

/** Misma idea que `normalizar_capital_iva_subtotal` en el backend (subtotal entero en guaraníes). */
export function normalizarCapitalIvaGuaranies(
  capital: number,
  iva: number,
  ivaPct: number,
): { capital: number; iva: number } {
  const sub = Math.round(Number(capital) + Number(iva))
  if (sub <= 0) return { capital: 0, iva: 0 }
  const pct = Math.round(Number(ivaPct) || 5)
  const ivaN = Math.round(ivaDesdeMontoLinea70_30(sub, pct))
  return { capital: sub - ivaN, iva: ivaN }
}

function ivaMoraEnteroGuaranies(
  interes: number,
  venta: Record<string, unknown> | null | undefined,
): number {
  if (venta && venta.iva_interes === false) return 0
  const i = Math.round(Number(interes) || 0)
  if (i <= 0) return 0
  return Math.round(ivaDesdeInteresMoratorio(i))
}

/**
 * Línea sin mora: si la API envía `total_programado` (total del plan sin mora), desglosa 70/30 sobre ese monto.
 * Si no, ancla en total − interés − IVA/10 sobre interés, o en capital+iva si no hay interés.
 */
export function capitalIvaTotalSinMoraDesdeFila(
  fila: Record<string, unknown>,
  venta: Record<string, unknown> | null | undefined,
  ivaPct: number,
): { capital: number; iva: number; interes: number; total: number } {
  const capital = Number(fila.capital) || 0
  const iva = Number(fila.iva) || 0
  const interesVal = Math.round(Number(fila.interes) || 0)
  const totalOrig = Math.round(Number(fila.total) || capital + iva + interesVal)
  const totalProgramado = Math.round(Number(fila.total_programado) || 0)
  const pct = Math.round(Number(ivaPct) || 5)
  let subSinMora: number
  if (totalProgramado > 0) {
    subSinMora = totalProgramado
  } else if (interesVal > 0) {
    const ivInt = ivaMoraEnteroGuaranies(interesVal, venta)
    subSinMora = totalOrig - interesVal - ivInt
  } else {
    subSinMora = Math.round(capital + iva)
  }
  if (subSinMora <= 0) return { capital: 0, iva: 0, interes: 0, total: 0 }
  const ivaN = Math.round(ivaDesdeMontoLinea70_30(subSinMora, pct))
  const capN = subSinMora - ivaN
  return { capital: capN, iva: ivaN, interes: 0, total: subSinMora }
}

/**
 * Línea CON mora ACUMULATIVA: interés mensual × meses de atraso, calculado sobre el costo
 * de la línea sin mora (capital + IVA base). El IVA mostrado incluye el IVA sobre interés.
 * Es la fuente de verdad de pantalla/payload y debe coincidir con el backend.
 */
export function montosLineaConMoraAcumulada(
  fila: Record<string, unknown>,
  venta: Record<string, unknown> | null | undefined,
  ivaPct: number,
  mesesAtraso: number,
): { capital: number; iva: number; interes: number; total: number } {
  const sinMora = capitalIvaTotalSinMoraDesdeFila(fila, venta, ivaPct)
  const meses = Math.max(0, Math.floor(Number(mesesAtraso) || 0))
  if (meses <= 0) return sinMora
  const pctInteres = Number(venta?.porcentaje_interes) || 0
  if (pctInteres <= 0) return sinMora
  const costoBase = sinMora.capital + sinMora.iva
  const interes = Math.round((costoBase * pctInteres) / 100 * meses)
  const ivaMora = ivaMoraEnteroGuaranies(interes, venta)
  return {
    capital: sinMora.capital,
    iva: sinMora.iva + ivaMora,
    interes,
    total: sinMora.capital + sinMora.iva + ivaMora + interes,
  }
}

/**
 * Montos de línea para pantalla y payload según la fecha de pago seleccionada:
 * - Mismo mes calendario que el vencimiento (o antes): sin interés moratorio (IVA 70/30).
 * - Mes(es) posterior(es): interés moratorio ACUMULATIVO (× meses de atraso) con su IVA.
 */
export function montosLineaRespetandoFechaPago(
  fila: Record<string, unknown>,
  fechaPagoRaw: string | undefined | null,
  venta: Record<string, unknown> | null | undefined,
): { capital: number; iva: number; interes: number; total: number } {
  const capital = Number(fila.capital) || 0
  const iva = Number(fila.iva) || 0
  const interes = Number(fila.interes) || 0
  const totalOrig = Number(fila.total) || capital + iva + interes

  const fp = String(fechaPagoRaw || "").trim().split("T")[0]
  if (!fp || !/^\d{4}-\d{2}-\d{2}$/.test(fp)) {
    return { capital, iva, interes, total: totalOrig }
  }

  const pct = Math.round(Number(venta?.iva_porcentaje) || 5)

  if (fila.id === "contado" || fila.es_contado) {
    return { capital, iva, interes, total: totalOrig }
  }

  if (fila.id === "entrega" || fila.es_entrega) {
    const fe =
      parseFechaIsoODdmmyyyy(venta?.fecha_entrega) ?? parseFechaIsoODdmmyyyy(venta?.fecha)
    const meses = mesesAtrasoPorFechas(fp, fe)
    if (meses <= 0) return capitalIvaTotalSinMoraDesdeFila(fila, venta, pct)
    return montosLineaConMoraAcumulada(fila, venta, pct, meses)
  }

  // Cuotas mensuales y refuerzos: misma regla acumulativa por su fecha de vencimiento.
  const fv = parseFechaIsoODdmmyyyy(fila.fecha_vencimiento)
  const meses = mesesAtrasoPorFechas(fp, fv)
  if (meses <= 0) return capitalIvaTotalSinMoraDesdeFila(fila, venta, pct)
  return montosLineaConMoraAcumulada(fila, venta, pct, meses)
}

/**
 * Aplica `montosLineaRespetandoFechaPago` solo a filas cuyo `id` está en `idsSeleccion`.
 * El resto conserva capital/IVA/interés del calendario (p. ej. mora según datos cargados).
 */
export function filasMontosAjustadosSoloSeleccion<T extends Record<string, unknown>>(
  filas: T[],
  idsSeleccion: readonly (string | number)[],
  fechaPagoRaw: string | undefined | null,
  venta: Record<string, unknown> | null | undefined,
): T[] {
  const fp = String(fechaPagoRaw || "").trim().split("T")[0]
  if (!venta || !fp || !/^\d{4}-\d{2}-\d{2}$/.test(fp) || !idsSeleccion.length) {
    return filas
  }
  const set = new Set(idsSeleccion.map((id) => String(id)))
  return filas.map((row) => {
    const rid = row.id
    if (rid == null || !set.has(String(rid))) return row
    return { ...row, ...montosLineaRespetandoFechaPago(row, fp, venta) } as T
  })
}
