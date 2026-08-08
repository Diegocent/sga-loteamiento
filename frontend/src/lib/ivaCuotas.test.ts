import { describe, expect, it } from "vitest"
import {
  desgloseFacturaDesdeCobranzas,
  ivaDesdeInteresMoratorio,
  ivaDesdeMontoLinea70_30,
} from "./ivaCuotas"

describe("ivaDesdeMontoLinea70_30", () => {
  it("calcula IVA 5% como G/21 sobre el 30% del monto", () => {
    expect(ivaDesdeMontoLinea70_30(1000, 5)).toBeCloseTo((1000 * 0.3) / 21, 6)
  })

  it("calcula IVA 10% como G/11 sobre el 30% del monto", () => {
    expect(ivaDesdeMontoLinea70_30(1000, 10)).toBeCloseTo((1000 * 0.3) / 11, 6)
  })

  it("devuelve 0 para montos no positivos", () => {
    expect(ivaDesdeMontoLinea70_30(0, 5)).toBe(0)
    expect(ivaDesdeMontoLinea70_30(-100, 5)).toBe(0)
  })
})

describe("ivaDesdeInteresMoratorio", () => {
  it("es siempre interés / 10", () => {
    expect(ivaDesdeInteresMoratorio(1000)).toBe(100)
  })

  it("devuelve 0 si no hay interés", () => {
    expect(ivaDesdeInteresMoratorio(0)).toBe(0)
    expect(ivaDesdeInteresMoratorio(-50)).toBe(0)
  })
})

describe("desgloseFacturaDesdeCobranzas", () => {
  it("sin interés y venta al 5%: todo el IVA cae en iva5, iva10 en 0", () => {
    const iva = ivaDesdeMontoLinea70_30(1000, 5)
    const fuentes = [
      { importe_cuota: 1000 - iva, iva_cobrado: iva, interes_cobrado: 0, total_cobrado: 1000 },
    ]
    const r = desgloseFacturaDesdeCobranzas(fuentes, 5, true)
    expect(r.total).toBeCloseTo(1000, 6)
    expect(r.iva5).toBeCloseTo(iva, 6)
    expect(r.iva10).toBeCloseTo(0, 6)
    expect(r.exentas).toBeCloseTo(1000 * 0.7, 6)
  })

  it("gravada5 es el 30% de la cuota CON el IVA incluido (no la base neta sin IVA)", () => {
    // Caso reportado: cuota de Gs. 541.667 con montos persistidos ya redondeados a enteros
    // (como ocurre en producción), facturada al 5%, sin interés.
    const capitalConIva = 541667
    const ivaExacto = ivaDesdeMontoLinea70_30(capitalConIva, 5) // 7738.1
    const ivaRedondeado = Math.round(ivaExacto) // 7738 (guaraníes enteros persistidos)
    const capital = capitalConIva - ivaRedondeado
    const fuentes = [
      {
        importe_cuota: capital,
        iva_cobrado: ivaRedondeado,
        interes_cobrado: 0,
        total_cobrado: capitalConIva,
      },
    ]
    const r = desgloseFacturaDesdeCobranzas(fuentes, 5, true)
    // 162.500 (30% exacto de la cuota), no 162.498 (que daría iva×21 = 7738×21 al amplificar
    // el redondeo de iva_cobrado).
    expect(r.gravada5).toBeCloseTo(capitalConIva * 0.3, 6)
    expect(Math.round(r.gravada5)).toBe(162500)
    expect(r.gravada10).toBe(0)
    // Exenta + Gravada5 reconstruyen el 100% de la cuota sin sumar el IVA aparte.
    expect(r.exentas + r.gravada5).toBeCloseTo(capitalConIva, 6)
  })

  it("con interés y venta al 5%: el IVA del interés (10%) va a iva10 y gravada10, no se pierde", () => {
    const capitalConIva = 1000
    const ivaBase = ivaDesdeMontoLinea70_30(capitalConIva, 5)
    const capital = capitalConIva - ivaBase
    const interes = 200
    const ivaInteres = ivaDesdeInteresMoratorio(interes) // 20
    const fuentes = [
      {
        importe_cuota: capital,
        iva_cobrado: ivaBase + ivaInteres,
        interes_cobrado: interes,
        total_cobrado: capital + interes + ivaBase + ivaInteres,
      },
    ]
    const r = desgloseFacturaDesdeCobranzas(fuentes, 5, true)
    // Antes del fix, iva10 quedaba en 0 y el iva del interés se perdía dentro de un recalculo 70/30.
    expect(r.iva10).toBeCloseTo(ivaInteres, 6)
    expect(r.iva5).toBeCloseTo(ivaBase, 6)
    expect(r.exentas).toBeCloseTo(capitalConIva * 0.7, 6)
    expect(r.gravada5).toBeCloseTo(capitalConIva * 0.3, 6)
    // Gravada10 del interés = interés + IVA(interés) (IVA sumado aparte, no incluido).
    expect(r.gravada10).toBeCloseTo(interes + ivaInteres, 6)
    // La suma de exenta + gravada5 + gravada10 reconstruye el total cobrado (sin sumar el IVA aparte).
    expect(r.exentas + r.gravada5 + r.gravada10).toBeCloseTo(r.total, 6)
  })

  it("con interés y venta al 10%: capital e interés se combinan en iva10 y gravada10 (misma tasa)", () => {
    const capitalConIva = 1000
    const ivaBase = ivaDesdeMontoLinea70_30(capitalConIva, 10)
    const capital = capitalConIva - ivaBase
    const interes = 300
    const ivaInteres = ivaDesdeInteresMoratorio(interes)
    const fuentes = [
      {
        importe_cuota: capital,
        iva_cobrado: ivaBase + ivaInteres,
        interes_cobrado: interes,
        total_cobrado: capital + interes + ivaBase + ivaInteres,
      },
    ]
    const r = desgloseFacturaDesdeCobranzas(fuentes, 10, true)
    expect(r.iva5).toBe(0)
    expect(r.gravada5).toBe(0)
    expect(r.iva10).toBeCloseTo(ivaBase + ivaInteres, 6)
    expect(r.gravada10).toBeCloseTo(capitalConIva * 0.3 + interes + ivaInteres, 6)
    expect(r.exentas + r.gravada10).toBeCloseTo(r.total, 6)
  })

  it("si iva_interes está desactivado, el interés no suma IVA aunque haya mora", () => {
    const fuentes = [
      { importe_cuota: 900, iva_cobrado: 47.6, interes_cobrado: 200, total_cobrado: 1147.6 },
    ]
    const r = desgloseFacturaDesdeCobranzas(fuentes, 5, false)
    // Con la flag apagada, todo el iva_cobrado persistido se interpreta como IVA de capital.
    expect(r.iva5).toBeCloseTo(47.6, 6)
    expect(r.iva10).toBeCloseTo(0, 6)
  })

  it("combina varias fuentes (ej. entrega + cuotas + refuerzo)", () => {
    const f1 = { importe_cuota: 500, iva_cobrado: 25, interes_cobrado: 0, total_cobrado: 525 }
    const f2 = { importe_cuota: 300, iva_cobrado: 15 + 10, interes_cobrado: 100, total_cobrado: 425 }
    const r = desgloseFacturaDesdeCobranzas([f1, f2], 5, true)
    expect(r.total).toBeCloseTo(950, 6)
    expect(r.iva5).toBeCloseTo(40, 6)
    expect(r.iva10).toBeCloseTo(10, 6)
  })

  it("escala el desglose proporcionalmente si el neto cobrado difiere del bruto (otros_cargos/descuentos)", () => {
    const capitalConIva = 1000
    const ivaBase = ivaDesdeMontoLinea70_30(capitalConIva, 5)
    const capital = capitalConIva - ivaBase
    const interes = 100
    const ivaInteres = ivaDesdeInteresMoratorio(interes)
    // Neto cobrado con un descuento de 50 aplicado sobre el bruto.
    const bruto = capital + interes + ivaBase + ivaInteres
    const neto = bruto - 50
    const fuentes = [
      { importe_cuota: capital, iva_cobrado: ivaBase + ivaInteres, interes_cobrado: interes, total_cobrado: neto },
    ]
    const r = desgloseFacturaDesdeCobranzas(fuentes, 5, true)
    expect(r.total).toBeCloseTo(neto, 6)
    expect(r.exentas + r.gravada5 + r.gravada10).toBeCloseTo(neto, 6)
  })

  it("caso exacto del cliente: cuota Gs. 1.000.000, IVA 5%, 2 meses de atraso al 3% mensual", () => {
    // Igual a lo persistido por el backend en `registrar_cobranzas_multiples` para este caso
    // (ver test_registrar_multiple_caso_exacto_cuota_1m_2_meses_atraso_iva5 en el backend):
    // interés = 1.000.000 × 3% × 2 = 60.000; IVA interés = 60.000 / 10 = 6.000;
    // IVA capital = round((1.000.000 × 0.30) / 21) = 14.286; capital neto = 1.000.000 − 14.286 = 985.714.
    const fuentes = [
      { importe_cuota: 985714, iva_cobrado: 14286 + 6000, interes_cobrado: 60000, total_cobrado: 1066000 },
    ]
    const r = desgloseFacturaDesdeCobranzas(fuentes, 5, true)
    expect(r.total).toBe(1066000)
    // Exenta (70% del capital) + Gravada 5% (30% del capital) = 100% de la cuota SIN el interés.
    expect(Math.round(r.exentas)).toBe(700000)
    expect(Math.round(r.gravada5)).toBe(300000)
    expect(Math.round(r.exentas) + Math.round(r.gravada5)).toBe(1000000)
    // Gravada 10% = interés + su IVA (66.000), nunca mezclado con el capital al 5%.
    expect(Math.round(r.gravada10)).toBe(66000)
    // IVA a liquidar: 5% sobre 300.000 (capital) = 14.286; 10% ya extraído directo del interés = 6.000.
    expect(Math.round(r.iva5)).toBe(14286)
    expect(r.iva10).toBe(6000)
  })

  it("sin fuentes devuelve todo en 0", () => {
    const r = desgloseFacturaDesdeCobranzas([], 5, true)
    expect(r).toEqual({ total: 0, exentas: 0, gravada5: 0, gravada10: 0, iva5: 0, iva10: 0 })
  })
})
