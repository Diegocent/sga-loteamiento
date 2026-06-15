/**
 * Generación pura del plan de cuotas (misma regla que PlanPagosTab / backend).
 * Exportada para tests y para evitar divergencias.
 */

import { ivaDesdeMontoLinea70_30, ivaDesdeInteresMoratorio } from "@/lib/ivaCuotas"

export interface CuotaGeneradaPlan {
  numero_cuota: number
  fecha_vencimiento: string
  capital: number
  interes: number
  iva: number
  total: number
  estado: string
}

export interface GenerarPlanCuotasInput {
  cantidadCuotas: number
  fechaInicio: string
  /** 1–31; si está fuera de rango se usa 10 */
  diaVencimiento: number
  /** Total − descuento − entrega − (refuerzo × n refuerzos) */
  capitalParaCuotas: number
  ivasCuotasPercent: number
  porcentajeInteresMoratorio: number
  ivasSobreIntereses: boolean
}

function parseFechaLocal(fechaStr: string): Date {
  if (!fechaStr) return new Date()
  const parts = fechaStr.split("-")
  if (parts.length === 3) {
    return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10))
  }
  return new Date(fechaStr)
}

function formatFechaISO(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/**
 * Entrega inicial y refuerzos anuales: mismo criterio que cada cuota del plan —
 * IVA 5%: (30% del monto) / 21; otras alícuotas: 30% × (pct/100).
 * Capital = monto total − IVA (redondeado).
 */
export function desgloseIvaMontoLinea(montoTotal: number, ivasCuotasPercent: number): {
  capital: number
  iva: number
  total: number
} {
  const m = Math.max(0, Math.round(Number(montoTotal)))
  if (m <= 0) return { capital: 0, iva: 0, total: 0 }
  const pct = Number(ivasCuotasPercent) > 0 ? Number(ivasCuotasPercent) : 5
  const iva = Math.round(ivaDesdeMontoLinea70_30(m, pct))
  const capital = Math.round(m - iva)
  return { capital, iva, total: m }
}

/**
 * Genera las cuotas del calendario de pagos (simulación).
 */
export function generarCuotasPlan(input: GenerarPlanCuotasInput): CuotaGeneradaPlan[] {
  const {
    cantidadCuotas,
    fechaInicio,
    diaVencimiento: diaRaw,
    capitalParaCuotas,
    ivasCuotasPercent,
    porcentajeInteresMoratorio,
    ivasSobreIntereses,
  } = input

  const n = Math.max(0, Math.floor(cantidadCuotas))
  if (n < 1 || !fechaInicio) return []

  const diaV =
    Number(diaRaw) >= 1 && Number(diaRaw) <= 31 ? Math.floor(Number(diaRaw)) : 10

  const base = Math.max(0, capitalParaCuotas)
  const totalBasePorCuota = base / n
  /** Entero por cuota: desglose 70/30 sobre este monto garantiza capital + IVA = total sin mora. */
  const montoLineaSinMora = Math.round(totalBasePorCuota)

  const fechaBase = parseFechaLocal(fechaInicio)
  const mes0 = fechaBase.getMonth()
  const ano0 = fechaBase.getFullYear()
  const diaInicio = fechaBase.getDate()

  const fechaActual = new Date()
  fechaActual.setHours(0, 0, 0, 0)

  /**
   * Primera cuota en el mes de fecha inicio (no el mes siguiente).
   * Si día de vencimiento < día del mes en fecha inicio: la 1.ª cuota vence exactamente en
   * fecha inicio; las siguientes usan meses consecutivos con día = día de vencimiento.
   * Si no: todas las cuotas usan ese mes inicial y los siguientes con día = día de vencimiento
   * (acotado al último día del mes si aplica).
   */
  const primeraCuotaEsFechaInicioExacta = diaV < diaInicio

  const cuotas: CuotaGeneradaPlan[] = []

  for (let i = 1; i <= n; i++) {
    let fechaVencimiento: Date

    if (primeraCuotaEsFechaInicioExacta && i === 1) {
      fechaVencimiento = new Date(ano0, mes0, diaInicio)
    } else {
      let mesObjetivo = mes0 + (i - 1)
      let anoObjetivo = ano0
      while (mesObjetivo > 11) {
        mesObjetivo -= 12
        anoObjetivo += 1
      }
      const ultimoDiaMes = new Date(anoObjetivo, mesObjetivo + 1, 0).getDate()
      const diaReal = Math.min(diaV, ultimoDiaMes)
      fechaVencimiento = new Date(anoObjetivo, mesObjetivo, diaReal)
    }

    fechaVencimiento.setHours(0, 0, 0, 0)

    const estaVencida = fechaVencimiento < fechaActual
    const estado = estaVencida ? "Vencida" : "Pendiente"
    // Interés moratorio ACUMULATIVO: meses calendario de atraso entre vencimiento y hoy.
    const mesesAtraso = Math.max(
      0,
      (fechaActual.getFullYear() - fechaVencimiento.getFullYear()) * 12 +
        (fechaActual.getMonth() - fechaVencimiento.getMonth()),
    )

    const des = desgloseIvaMontoLinea(montoLineaSinMora, ivasCuotasPercent)
    let interesPorCuota = 0
    if (mesesAtraso > 0 && porcentajeInteresMoratorio > 0) {
      const baseInteres = des.capital + des.iva
      interesPorCuota = baseInteres * (porcentajeInteresMoratorio / 100) * mesesAtraso
    }
    const interesR = Math.round(interesPorCuota)
    const ivaInteres =
      estaVencida && ivasSobreIntereses && interesR > 0
        ? Math.round(ivaDesdeInteresMoratorio(interesR))
        : 0

    cuotas.push({
      numero_cuota: i,
      fecha_vencimiento: formatFechaISO(fechaVencimiento),
      capital: des.capital,
      interes: interesR,
      iva: des.iva + ivaInteres,
      total: des.capital + interesR + des.iva + ivaInteres,
      estado,
    })
  }

  return cuotas
}
