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
