import { describe, expect, it } from "vitest"
import {
  aplicaMoraPorFechas,
  filasMontosAjustadosSoloSeleccion,
  mesesAtrasoPorFechas,
  montosLineaRespetandoFechaPago,
  parseFechaIsoODdmmyyyy,
} from "./cobranzaFechaPago"

describe("parseFechaIsoODdmmyyyy", () => {
  it("parsea ISO y dd/mm/yyyy", () => {
    expect(parseFechaIsoODdmmyyyy("2025-12-10T00:00:00")).toBe("2025-12-10")
    expect(parseFechaIsoODdmmyyyy("10/12/2025")).toBe("2025-12-10")
  })
})

describe("aplicaMoraPorFechas", () => {
  it("no hay mora el mismo día, antes, ni en un día posterior del mismo mes calendario", () => {
    expect(aplicaMoraPorFechas("2025-12-10", "2025-12-10")).toBe(false)
    expect(aplicaMoraPorFechas("2025-10-09", "2025-12-10")).toBe(false)
    expect(aplicaMoraPorFechas("2025-12-31", "2025-12-10")).toBe(false)
  })
  it("hay mora si el cobro es en un mes calendario posterior al del vencimiento", () => {
    expect(aplicaMoraPorFechas("2026-01-05", "2025-12-10")).toBe(true)
    expect(aplicaMoraPorFechas("2026-01-01", "2025-12-31")).toBe(true)
  })
})

describe("mesesAtrasoPorFechas (interés acumulativo)", () => {
  it("0 meses en el mismo mes calendario o antes", () => {
    expect(mesesAtrasoPorFechas("2025-12-10", "2025-12-10")).toBe(0)
    expect(mesesAtrasoPorFechas("2025-12-31", "2025-12-10")).toBe(0)
    expect(mesesAtrasoPorFechas("2025-10-09", "2025-12-10")).toBe(0)
  })
  it("cuenta meses calendario de atraso", () => {
    expect(mesesAtrasoPorFechas("2026-01-05", "2025-12-10")).toBe(1)
    expect(mesesAtrasoPorFechas("2026-10-15", "2025-12-10")).toBe(10)
    expect(mesesAtrasoPorFechas("2026-12-01", "2025-12-31")).toBe(12)
  })
})

describe("montosLineaRespetandoFechaPago", () => {
  const venta = { iva_porcentaje: 5 }

  it("cuota mensual: cobro antes del vencimiento con total_programado ancla capital+IVA al plan (ej. 400.000)", () => {
    const fila = {
      id: 1,
      fecha_vencimiento: "2025-12-10",
      capital: 395_469,
      iva: 6_935,
      interes: 12_036,
      total: 414_440,
      total_programado: 400_000,
    }
    const m = montosLineaRespetandoFechaPago(fila, "2025-10-09", venta)
    expect(m.interes).toBe(0)
    expect(m.total).toBe(400_000)
    expect(m.capital + m.iva).toBe(400_000)
  })

  it("cuota mensual: sin total_programado, subtotal = total − interés − IVA mora", () => {
    const fila = {
      id: 1,
      fecha_vencimiento: "2025-12-10",
      capital: 395_469,
      iva: 6_935,
      interes: 12_036,
      total: 414_440,
    }
    const m = montosLineaRespetandoFechaPago(fila, "2025-10-09", venta)
    expect(m.interes).toBe(0)
    expect(m.capital + m.iva).toBe(m.total)
    const ivaMora = Math.round(12_036 / 10)
    expect(m.total).toBe(414_440 - 12_036 - ivaMora)
    expect(m.total).toBe(401_200)
  })

  it("si interés es 0 pero capital+IVA ≠ total_programado, corrige al plan aunque la fecha sea posterior al vencimiento", () => {
    const fila = {
      id: 1,
      fecha_vencimiento: "2025-12-10",
      capital: 395_469,
      iva: 5_731,
      interes: 0,
      total: 401_200,
      total_programado: 400_000,
    }
    const m = montosLineaRespetandoFechaPago(fila, "2026-01-15", venta)
    expect(m.total).toBe(400_000)
    expect(m.capital + m.iva).toBe(400_000)
  })

  it("cuota mensual: cobro después del día de vencimiento pero en el mismo mes → sin mora (regla empresa)", () => {
    const fila = {
      id: 1,
      fecha_vencimiento: "2025-12-10",
      capital: 395_469,
      iva: 6_935,
      interes: 12_036,
      total: 414_440,
      total_programado: 400_000,
    }
    const m = montosLineaRespetandoFechaPago(fila, "2025-12-28", venta)
    expect(m.interes).toBe(0)
    expect(m.total).toBe(400_000)
  })

  it("cuota mensual: cobro 1 mes después del vencimiento aplica interés × 1 e IVA sobre interés", () => {
    const ventaInteres = { iva_porcentaje: 5, porcentaje_interes: 3, iva_interes: true }
    const fila = {
      id: 1,
      fecha_vencimiento: "2025-12-10",
      capital: 394_286,
      iva: 5_714,
      interes: 0,
      total: 400_000,
      total_programado: 400_000,
    }
    const m = montosLineaRespetandoFechaPago(fila, "2026-01-15", ventaInteres)
    expect(m.interes).toBe(12_000) // 400.000 × 3% × 1
    expect(m.iva).toBe(5_714 + 1_200) // IVA base + IVA sobre interés (interés / 10)
    expect(m.total).toBe(394_286 + 5_714 + 1_200 + 12_000)
  })

  it("interés ACUMULATIVO: 10 meses de atraso aplican interés × 10", () => {
    const ventaInteres = { iva_porcentaje: 5, porcentaje_interes: 3, iva_interes: true }
    const fila = {
      id: 1,
      fecha_vencimiento: "2025-12-10",
      capital: 394_286,
      iva: 5_714,
      interes: 0,
      total: 400_000,
      total_programado: 400_000,
    }
    const m = montosLineaRespetandoFechaPago(fila, "2026-10-15", ventaInteres)
    expect(m.interes).toBe(120_000) // 400.000 × 3% × 10
    expect(m.iva).toBe(5_714 + 12_000) // IVA base + IVA sobre interés acumulado
    expect(m.total).toBe(394_286 + 5_714 + 12_000 + 120_000)
  })

  it("interés acumulativo respeta IVA sobre interés desactivado (iva_interes false)", () => {
    const ventaSinIvaInteres = { iva_porcentaje: 5, porcentaje_interes: 3, iva_interes: false }
    const fila = {
      id: 1,
      fecha_vencimiento: "2025-12-10",
      capital: 394_286,
      iva: 5_714,
      interes: 0,
      total: 400_000,
      total_programado: 400_000,
    }
    const m = montosLineaRespetandoFechaPago(fila, "2026-03-15", ventaSinIvaInteres)
    expect(m.interes).toBe(36_000) // 400.000 × 3% × 3
    expect(m.iva).toBe(5_714) // sin IVA sobre interés
  })
})

describe("filasMontosAjustadosSoloSeleccion", () => {
  const venta = { iva_porcentaje: 5 }
  const filas = [
    {
      id: 1,
      fecha_vencimiento: "2025-12-10",
      capital: 100,
      iva: 10,
      interes: 50,
      total: 165,
    },
    {
      id: 2,
      fecha_vencimiento: "2026-06-01",
      capital: 200,
      iva: 20,
      interes: 80,
      total: 300,
    },
  ]

  it("solo ajusta filas cuyo id está en la selección", () => {
    const out = filasMontosAjustadosSoloSeleccion(filas, [1], "2025-12-01", venta)
    expect(out[0].interes).toBe(0)
    expect(out[1].interes).toBe(80)
  })

  it("sin selección no modifica ninguna fila", () => {
    const out = filasMontosAjustadosSoloSeleccion(filas, [], "2025-12-01", venta)
    expect(out[0].interes).toBe(50)
    expect(out[1].interes).toBe(80)
  })
})
