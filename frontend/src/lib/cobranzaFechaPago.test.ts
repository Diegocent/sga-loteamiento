import { describe, expect, it } from "vitest"
import {
  aplicaMoraPorFechas,
  filasMontosAjustadosSoloSeleccion,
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

  it("cuota mensual: cobro en mes posterior al vencimiento mantiene montos del listado (mora)", () => {
    const fila = {
      id: 1,
      fecha_vencimiento: "2025-12-10",
      capital: 395_469,
      iva: 6_935,
      interes: 12_036,
      total: 414_440,
    }
    const m = montosLineaRespetandoFechaPago(fila, "2026-01-15", venta)
    expect(m.interes).toBe(12_036)
    expect(m.total).toBe(414_440)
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
