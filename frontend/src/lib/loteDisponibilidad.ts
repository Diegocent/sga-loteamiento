/** Lotes elegibles para registrar una venta nueva. */
export function loteDisponibleParaNuevaVenta(lote: any): boolean {
  const st = (lote?.estado ?? "").toString().trim().toLowerCase()
  if (st === "vendido" || st === "finalizado") return false
  if (st === "cancelado" || st === "cancelada") return false
  return true
}

/**
 * Lotes que pueden elegirse en cobranzas (búsqueda rápida).
 * Excluye "finalizado" = operación totalmente cobrada (misma lógica que el listado de catálogos).
 */
export function lotePermiteBusquedaCobranza(lote: any): boolean {
  const st = (lote?.estado ?? "").toString().trim().toLowerCase()
  return st !== "finalizado"
}
