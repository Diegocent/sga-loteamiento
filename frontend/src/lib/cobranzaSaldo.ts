/**
 * Saldo total de la operación alineado al calendario de pagos (ventas):
 * suma de saldos de cuotas/entrega en lista + refuerzos anuales pendientes
 * (no vienen como filas en la API de cobranzas).
 */
import { desgloseIvaMontoLinea } from "@/pages/ventas/tabs/planPagosCuotas"

export function saldoTotalOperacion(venta: any): number {
  if (!venta) return 0
  /** Saldo oficial del mismo criterio que el backend tras los cobros (incluye adelanto, entrega, refuerzos). */
  const so = venta.saldo_operacion_servidor
  if (typeof so === "number" && !Number.isNaN(so)) {
    return Math.max(0, so)
  }
  if (so != null && so !== "") {
    const parsed = Number(so)
    if (!Number.isNaN(parsed)) return Math.max(0, parsed)
  }
  const ivaPct = Number(venta.iva_porcentaje) || 5
  const cuotas = Array.isArray(venta.cuotas) ? venta.cuotas : []
  let sum = 0
  for (const c of cuotas) {
    if (c.estado !== "Pendiente" && c.estado !== "Vencida") continue
    const saldo =
      c.saldo !== null && c.saldo !== undefined ? Number(c.saldo) : Number(c.total) || 0
    sum += saldo
  }
  const totalRef = Math.max(0, Math.floor(Number(venta.cantidad_refuerzos) || 0))
  const pagados = Number(venta.cantidad_refuerzos_pagados) || 0
  const pendientesRef = Math.max(0, totalRef - pagados)
  const montoRef = Number(venta.refuerzo) || 0
  for (let i = 0; i < pendientesRef; i++) {
    sum += desgloseIvaMontoLinea(montoRef, ivaPct).total
  }
  return sum
}

/**
 * Cuota objetivo del adelanto (misma lógica que registrar-multiple en backend):
 * pendiente/vencida con saldo, no incluida en este cobro; la de menor numero_cuota primero.
 * Si no hay ninguna fuera del lote (caso raro), fallback: pendientes con n.º > máximo seleccionado.
 */
export function getSiguienteCuotaParaAdelanto(
  ventaCuotas: any[] | undefined,
  cuotasMensualesEnCobro: { id: number | string; numero_cuota?: number | string }[],
): { cuota: any; saldo: number } | null {
  if (!Array.isArray(ventaCuotas) || ventaCuotas.length === 0) return null
  const idsProcesados = new Set(cuotasMensualesEnCobro.map((c) => c.id))
  const maxNum = Math.max(0, ...cuotasMensualesEnCobro.map((c) => Number(c.numero_cuota) || 0))

  const pendiente = (c: any) =>
    c &&
    (c.estado === "Pendiente" || c.estado === "Vencida") &&
    (c.saldo === null || c.saldo === undefined || Number(c.saldo) > 0.001)

  let candidatas = ventaCuotas.filter((c) => pendiente(c) && !idsProcesados.has(c.id))
  candidatas.sort((a, b) => (Number(a.numero_cuota) || 0) - (Number(b.numero_cuota) || 0))
  if (candidatas.length === 0) {
    candidatas = ventaCuotas
      .filter((c) => pendiente(c) && (Number(c.numero_cuota) || 0) > maxNum)
      .sort((a, b) => (Number(a.numero_cuota) || 0) - (Number(b.numero_cuota) || 0))
  }
  const cuota = candidatas[0]
  if (!cuota) return null
  const saldoRaw = cuota.saldo !== null && cuota.saldo !== undefined ? cuota.saldo : cuota.total
  const saldo = Number(saldoRaw) || 0
  return { cuota, saldo }
}
