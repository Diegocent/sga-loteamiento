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

/** Mora si el cobro cae en un mes calendario posterior al mes del vencimiento (alineado al backend). */
export function aplicaMoraPorFechas(fechaPagoIso: string | null | undefined, fechaVencIso: string | null): boolean {
  if (!fechaPagoIso || !fechaVencIso) return false
  const fp = fechaPagoIso.split("T")[0]
  const fv = fechaVencIso.split("T")[0]
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fp) || !/^\d{4}-\d{2}-\d{2}$/.test(fv)) return false
  const [py, pm] = fp.split("-").map(Number)
  const [vy, vm] = fv.split("-").map(Number)
  return py > vy || (py === vy && pm > vm)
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
 * Montos de línea para pantalla y payload si la fecha de pago no es posterior al vencimiento:
 * sin interés moratorio y sin IVA sobre interés (reexpresa IVA de línea con regla 70/30).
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
    if (fe && !aplicaMoraPorFechas(fp, fe)) {
      return capitalIvaTotalSinMoraDesdeFila(fila, venta, pct)
    }
    return { capital, iva, interes, total: totalOrig }
  }

  if (fila.es_refuerzo) {
    const fv = parseFechaIsoODdmmyyyy(fila.fecha_vencimiento)
    if (fv && !aplicaMoraPorFechas(fp, fv)) {
      return capitalIvaTotalSinMoraDesdeFila(fila, venta, pct)
    }
    return { capital, iva, interes, total: totalOrig }
  }

  const fv = parseFechaIsoODdmmyyyy(fila.fecha_vencimiento)
  if (fv && !aplicaMoraPorFechas(fp, fv)) {
    return capitalIvaTotalSinMoraDesdeFila(fila, venta, pct)
  }

  const tp = Math.round(Number(fila.total_programado) || 0)
  const interesR = Math.round(Number(fila.interes) || 0)
  if (tp > 0 && interesR <= 0 && Math.abs(Math.round(capital + iva) - tp) > 1) {
    return capitalIvaTotalSinMoraDesdeFila(fila, venta, pct)
  }

  return { capital, iva, interes, total: totalOrig }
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
