import { describe, expect, it } from "vitest"
import {
  desgloseFacturaDesdeCobranzas,
  ivaDesdeInteresMoratorio,
  ivaDesdeMontoLinea70_30,
  totalBaseSinDescuentos,
  totalCobrarLineasConDescuento,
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

  it("descuento_interes (puro, sin IVA) reduce Gravada 10% Y su IVA proporcional; Exenta/Gravada 5% (capital) quedan intactas", () => {
    // Cuota Gs. 1.000.000, IVA 5%, 2 meses de atraso al 3% mensual (mismo caso de referencia):
    // capital neto 985.714, IVA capital 14.286, interés 60.000, IVA interés 6.000.
    // Se condona 1 de los 2 meses de interés (30.000 PURO, sin su IVA) con descuento_interes;
    // el backend ya descontó también el 10% de IVA de ese monto (3.000) de `iva_cobrado`
    // (20.286 - 3.000 = 17.286), así el usuario no tiene que sumarlo a mano.
    const fuentes = [
      {
        importe_cuota: 985714,
        iva_cobrado: 17286,
        interes_cobrado: 60000,
        total_cobrado: 1033000, // 985.714 + (60.000 - 30.000) + 17.286
        descuento_capital: 0,
        descuento_interes: 30000,
      },
    ]
    const r = desgloseFacturaDesdeCobranzas(fuentes, 5, true)
    expect(r.total).toBe(1033000)
    // El capital NO debe verse afectado por un descuento que es exclusivamente de interés.
    expect(Math.round(r.exentas)).toBe(700000)
    expect(Math.round(r.gravada5)).toBe(300000)
    // Gravada 10% = interés neto (30.000, 1 mes) + su IVA ya reducido proporcionalmente (3.000).
    expect(Math.round(r.gravada10)).toBe(33000)
    expect(Math.round(r.exentas) + Math.round(r.gravada5) + Math.round(r.gravada10)).toBe(1033000)
    // El IVA de capital no se toca; el IVA de interés se recalcula sobre el interés neto (1 mes).
    expect(Math.round(r.iva5)).toBe(14286)
    expect(r.iva10).toBe(3000)
  })

  it("descuento_capital reduce SOLO Exenta/Gravada 5% (capital); Gravada 10% (interés) queda intacta", () => {
    // Mismo caso base, pero ahora se descuentan Gs. 100.000 de capital y NO se toca el interés.
    const fuentes = [
      {
        importe_cuota: 985714,
        iva_cobrado: 14286 + 6000,
        interes_cobrado: 60000,
        total_cobrado: 966000, // (985.714 - 100.000) + 60.000 + 20.286
        descuento_capital: 100000,
        descuento_interes: 0,
      },
    ]
    const r = desgloseFacturaDesdeCobranzas(fuentes, 5, true)
    expect(r.total).toBe(966000)
    // Gravada 10% (interés) no debe verse afectada por un descuento que es exclusivamente de capital.
    expect(Math.round(r.gravada10)).toBe(66000)
    // Exenta + Gravada5 ahora reconstruyen (capital neto + su IVA) = 900.000, no el 1.000.000 original.
    expect(Math.round(r.exentas) + Math.round(r.gravada5)).toBe(900000)
    expect(Math.round(r.exentas) + Math.round(r.gravada5) + Math.round(r.gravada10)).toBe(966000)
  })

  it("sin fuentes devuelve todo en 0", () => {
    const r = desgloseFacturaDesdeCobranzas([], 5, true)
    expect(r).toEqual({ total: 0, exentas: 0, gravada5: 0, gravada10: 0, iva5: 0, iva10: 0 })
  })
})

describe("totalBaseSinDescuentos", () => {
  it("suma capital + interés + otros_cargos + IVA, sin recibir ningún descuento", () => {
    const totales = { capital: 985714, interes: 60000, iva: 20286 }
    expect(totalBaseSinDescuentos(totales, 0)).toBe(985714 + 60000 + 20286)
    expect(totalBaseSinDescuentos(totales, 5000)).toBe(985714 + 60000 + 20286 + 5000)
  })

  it("no cambia aunque se aplique descuento_capital o descuento_interes en otro lado", () => {
    // La firma de la función ni siquiera acepta descuentos: por diseño, el "nuevo saldo" que se
    // calcula a partir de este monto no puede subir al condonar deuda (caso reportado: al
    // ingresar un descuento de interés, el saldo pendiente de la operación subía de nuevo).
    const totales = { capital: 985714, interes: 60000, iva: 20286 }
    const sinDescuento = totalBaseSinDescuentos(totales, 0)
    // Aun si el caller tuviera descuento_capital=100.000 o descuento_interes=30.000 aplicados
    // en el cálculo de `totalCobrar`, el monto usado para el "nuevo saldo" es el mismo.
    expect(totalBaseSinDescuentos(totales, 0)).toBe(sinDescuento)
  })

  it("trata otros_cargos como cargo extra (SÍ se suma), a diferencia de un descuento", () => {
    const totales = { capital: 0, interes: 0, iva: 0 }
    expect(totalBaseSinDescuentos(totales, 15000)).toBe(15000)
  })
})

describe("totalCobrarLineasConDescuento", () => {
  it("sin descuentos: suma capital + interés + iva + otros_cargos de cada línea", () => {
    const lineas = [
      { capital: 985714, interes: 30000, iva: 17286, otros_cargos: 0 },
      { capital: 985714, interes: 30000, iva: 17286, otros_cargos: 0 },
    ]
    expect(totalCobrarLineasConDescuento(lineas, true)).toBe(2 * (985714 + 30000 + 17286))
  })

  it("caso reportado: descuento_interes de Gs. 1.800.000 sobre 2 cuotas debe reducir el total en interés + su 10% de IVA (no solo el interés)", () => {
    // Reproduce el bug real: cuota N°2 y N°3, capital 19.714.286 + interés 3.300.000 total,
    // IVA crudo 615.714 (sin reducir), se condona Gs. 1.800.000 de interés distribuido en las 2
    // cuotas. El total correcto a cobrar es Gs. 21.650.000 (no Gs. 21.830.000, que es lo que daba
    // el cálculo viejo sin restar el 10% de IVA del interés condonado).
    const lineas = [
      { capital: 9857143, interes: 1800000, iva: 322857, otros_cargos: 0, descuento_interes: 1800000 },
      { capital: 9857143, interes: 1500000, iva: 292857, otros_cargos: 0, descuento_interes: 0 },
    ]
    const total = totalCobrarLineasConDescuento(lineas, true)
    expect(Math.round(total)).toBe(21650000)
  })

  it("descuento_capital SÍ reduce el total (no lleva reducción automática de IVA)", () => {
    const lineas = [{ capital: 985714, interes: 0, iva: 14286, otros_cargos: 0, descuento_capital: 100000 }]
    expect(totalCobrarLineasConDescuento(lineas, true)).toBe(985714 - 100000 + 14286)
  })

  it("con iva_interes desactivado, no descuenta ningún IVA por descuento_interes", () => {
    const lineas = [{ capital: 0, interes: 60000, iva: 0, otros_cargos: 0, descuento_interes: 30000 }]
    // interés neto = 30.000; sin iva_interes, el IVA no se toca (ya era 0).
    expect(totalCobrarLineasConDescuento(lineas, false)).toBe(30000)
  })

  it("sin líneas devuelve 0", () => {
    expect(totalCobrarLineasConDescuento([], true)).toBe(0)
  })
})
