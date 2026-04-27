import { describe, it, expect } from "vitest"
import { generarCuotasPlan, desgloseIvaMontoLinea } from "./planPagosCuotas"
import { ivaDesdeMontoLinea70_30, ivaDesdeInteresMoratorio } from "@/lib/ivaCuotas"

describe("generarCuotasPlan", () => {
  it("genera N cuotas con capital e IVA (regla 70/30 sobre total por cuota)", () => {
    const capitalParaCuotas = 12_000_000
    const n = 12
    const cuotas = generarCuotasPlan({
      cantidadCuotas: n,
      fechaInicio: "2026-01-15",
      diaVencimiento: 10,
      capitalParaCuotas,
      ivasCuotasPercent: 5,
      porcentajeInteresMoratorio: 0,
      ivasSobreIntereses: false,
    })
    expect(cuotas).toHaveLength(n)
    const totalPorCuota = capitalParaCuotas / n
    const ivaEsperado = ivaDesdeMontoLinea70_30(totalPorCuota, 5)
    const capitalEsperado = totalPorCuota - ivaEsperado
    expect(cuotas[0].numero_cuota).toBe(1)
    expect(cuotas[0].capital).toBe(Math.round(capitalEsperado))
    expect(cuotas[0].iva).toBe(Math.round(ivaEsperado))
    expect(cuotas[0].total).toBe(Math.round(capitalEsperado + ivaEsperado))
  })

  it("devuelve array vacío si cantidad de cuotas < 1", () => {
    expect(
      generarCuotasPlan({
        cantidadCuotas: 0,
        fechaInicio: "2026-01-01",
        diaVencimiento: 10,
        capitalParaCuotas: 1_000_000,
        ivasCuotasPercent: 5,
        porcentajeInteresMoratorio: 0,
        ivasSobreIntereses: false,
      }),
    ).toEqual([])
  })

  it("devuelve array vacío si no hay fecha de inicio", () => {
    expect(
      generarCuotasPlan({
        cantidadCuotas: 6,
        fechaInicio: "",
        diaVencimiento: 10,
        capitalParaCuotas: 1_000_000,
        ivasCuotasPercent: 5,
        porcentajeInteresMoratorio: 0,
        ivasSobreIntereses: false,
      }),
    ).toEqual([])
  })

  it("usa día 10 por defecto si diaVencimiento está fuera de 1–31", () => {
    const cuotas = generarCuotasPlan({
      cantidadCuotas: 1,
      fechaInicio: "2026-01-31",
      diaVencimiento: 0,
      capitalParaCuotas: 100_000,
      ivasCuotasPercent: 5,
      porcentajeInteresMoratorio: 0,
      ivasSobreIntereses: false,
    })
    expect(cuotas).toHaveLength(1)
    // 10 < 31 → 1.ª cuota = fecha inicio exacta
    expect(cuotas[0].fecha_vencimiento).toMatch(/^2026-01-31$/)
  })

  it("primera cuota en el mes de fecha inicio con día de vencimiento (ej. julio inicio → julio vence)", () => {
    const cuotas = generarCuotasPlan({
      cantidadCuotas: 1,
      fechaInicio: "2026-07-02",
      diaVencimiento: 12,
      capitalParaCuotas: 100_000,
      ivasCuotasPercent: 5,
      porcentajeInteresMoratorio: 0,
      ivasSobreIntereses: false,
    })
    expect(cuotas[0].fecha_vencimiento).toBe("2026-07-12")
  })

  it("si día vencimiento < día de fecha inicio: 1.ª cuota = fecha inicio; las demás siguen con día de vencimiento", () => {
    const cuotas = generarCuotasPlan({
      cantidadCuotas: 3,
      fechaInicio: "2026-07-15",
      diaVencimiento: 12,
      capitalParaCuotas: 300_000,
      ivasCuotasPercent: 5,
      porcentajeInteresMoratorio: 0,
      ivasSobreIntereses: false,
    })
    expect(cuotas[0].fecha_vencimiento).toBe("2026-07-15")
    expect(cuotas[1].fecha_vencimiento).toBe("2026-08-12")
    expect(cuotas[2].fecha_vencimiento).toBe("2026-09-12")
  })
})

describe("desgloseIvaMontoLinea (entrega / refuerzo)", () => {
  it("IVA 5% = (30% del monto) / 21; capital = resto", () => {
    const monto = 1_000_000
    const { capital, iva, total } = desgloseIvaMontoLinea(monto, 5)
    const ivaEsp = Math.round(ivaDesdeMontoLinea70_30(monto, 5))
    expect(iva).toBe(ivaEsp)
    expect(capital + iva).toBe(monto)
    expect(total).toBe(monto)
  })

  it("IVA 10% = (30% del monto) / 11; capital = resto", () => {
    const monto = 1_100_000
    const { capital, iva, total } = desgloseIvaMontoLinea(monto, 10)
    const ivaEsp = Math.round(ivaDesdeMontoLinea70_30(monto, 10))
    expect(iva).toBe(ivaEsp)
    expect(capital + iva).toBe(monto)
    expect(total).toBe(monto)
  })
})

describe("ivaDesdeInteresMoratorio", () => {
  it("IVA sobre interés = interés / 10", () => {
    expect(ivaDesdeInteresMoratorio(1000)).toBe(100)
    expect(ivaDesdeInteresMoratorio(0)).toBe(0)
  })
})
