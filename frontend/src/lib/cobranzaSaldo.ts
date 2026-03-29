/**
 * Saldo total de la operación alineado al calendario de pagos (ventas):
 * suma de saldos de cuotas/entrega en lista + refuerzos anuales pendientes
 * (no vienen como filas en la API de cobranzas).
 */
import { desgloseIvaMontoLinea } from "@/pages/ventas/tabs/planPagosCuotas"

export function saldoTotalOperacion(venta: any): number {
  if (!venta) return 0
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
