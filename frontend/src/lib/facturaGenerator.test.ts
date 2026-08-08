import { describe, expect, it } from "vitest"
import { desgloseFacturaDesdeCobranzas, ivaDesdeInteresMoratorio, ivaDesdeMontoLinea70_30 } from "./ivaCuotas"
import { itemColumnasPreimpresa, totalesItemsPreimpresa, type ItemFacturaPreimpresa } from "./facturaGenerator"

describe("itemColumnasPreimpresa: columnas Exenta / Gravada 5% / Gravada 10%", () => {
  it("Gravada 5% es el 30% de la cuota CON el IVA incluido (no la base neta sin IVA)", () => {
    // Caso reportado: cuota de Gs. 541.667 facturada al 5%, sin interés.
    const totalCuota = 541667
    const iva5 = ivaDesdeMontoLinea70_30(totalCuota, 5)
    const item: ItemFacturaPreimpresa = {
      descripcion: "Cuota",
      cantidad: 1,
      precioUnitario: totalCuota,
      exentas: totalCuota * 0.7,
      iva5,
      iva10: 0,
    }
    const c = itemColumnasPreimpresa(item)
    // El 30% de la cuota (con su IVA embebido), no el 154.760 (base neta) que se mostraba antes.
    expect(c.baseGravada5).toBeCloseTo(totalCuota * 0.3, 6)
    expect(c.baseGravada5).toBeCloseTo(iva5 * 21, 6)
    // Exenta (70%) + Gravada 5% (30%, con IVA incluido) reconstruye el 100% de la cuota,
    // sin necesidad de sumar el IVA por separado.
    expect(c.exentas + c.baseGravada5).toBeCloseTo(totalCuota, 6)
  })

  it("Gravada 10% (venta al 10%, sin interés) también es el 30% de la cuota con IVA incluido", () => {
    const totalCuota = 800000
    const iva10 = ivaDesdeMontoLinea70_30(totalCuota, 10)
    const item: ItemFacturaPreimpresa = {
      descripcion: "Cuota",
      cantidad: 1,
      precioUnitario: totalCuota,
      exentas: totalCuota * 0.7,
      iva5: 0,
      iva10,
    }
    const c = itemColumnasPreimpresa(item)
    expect(c.baseGravada10).toBeCloseTo(totalCuota * 0.3, 6)
    expect(c.baseGravada10).toBeCloseTo(iva10 * 11, 6)
    expect(c.exentas + c.baseGravada10).toBeCloseTo(totalCuota, 6)
  })

  it("interés moratorio (siempre al 10%, IVA sumado aparte) también cuadra con × 11", () => {
    // Gravada 10% = interés + IVA(interés) = interés × 1.1 = ivaInteres × 11.
    const interes = 50000
    const ivaInteres = ivaDesdeInteresMoratorio(interes)
    const item: ItemFacturaPreimpresa = {
      descripcion: "Cuota con mora",
      cantidad: 1,
      precioUnitario: interes + ivaInteres,
      exentas: 0,
      iva5: 0,
      iva10: ivaInteres,
    }
    const c = itemColumnasPreimpresa(item)
    expect(c.baseGravada10).toBeCloseTo(interes + ivaInteres, 6)
    expect(c.baseGravada10).toBeCloseTo(ivaInteres * 11, 6)
  })

  it("usa baseGravada5/baseGravada10 explícitos si el caller ya los provee", () => {
    const item: ItemFacturaPreimpresa = {
      descripcion: "Cuota",
      cantidad: 1,
      precioUnitario: 1000,
      exentas: 700,
      iva5: 10,
      baseGravada5: 300,
    }
    const c = itemColumnasPreimpresa(item)
    expect(c.baseGravada5).toBe(300)
  })

  it("con baseGravada5 explícito desde desgloseFacturaDesdeCobranzas no amplifica el redondeo del IVA persistido", () => {
    // Caso reportado: montos ya redondeados a guaraníes enteros (como persiste el backend).
    // Derivar la gravada desde iva5×21 amplificaba el redondeo (Gs. 162.498 en vez de 162.500);
    // FormularioCobranza ahora pasa `baseGravada5` ya calculado por `desgloseFacturaDesdeCobranzas`.
    const capitalConIva = 541667
    const ivaRedondeado = Math.round(ivaDesdeMontoLinea70_30(capitalConIva, 5))
    const capital = capitalConIva - ivaRedondeado
    const desglose = desgloseFacturaDesdeCobranzas(
      [{ importe_cuota: capital, iva_cobrado: ivaRedondeado, interes_cobrado: 0, total_cobrado: capitalConIva }],
      5,
      true,
    )
    const item: ItemFacturaPreimpresa = {
      descripcion: "Cuota",
      cantidad: 1,
      precioUnitario: desglose.total,
      exentas: desglose.exentas,
      iva5: desglose.iva5,
      iva10: desglose.iva10,
      baseGravada5: desglose.gravada5,
      baseGravada10: desglose.gravada10,
    }
    const c = itemColumnasPreimpresa(item)
    expect(Math.round(c.baseGravada5)).toBe(162500)
    expect(Math.round(c.exentas + c.baseGravada5)).toBe(capitalConIva)
  })

  it("sin IVA5/IVA10, la gravada correspondiente es 0", () => {
    const item: ItemFacturaPreimpresa = {
      descripcion: "Cuota",
      cantidad: 1,
      precioUnitario: 500,
      exentas: 500,
    }
    const c = itemColumnasPreimpresa(item)
    expect(c.baseGravada5).toBe(0)
    expect(c.baseGravada10).toBe(0)
  })
})

describe("totalesItemsPreimpresa", () => {
  it("suma exenta/gravada5/gravada10 de varios ítems combinando capital al 5% e interés al 10%", () => {
    const totalCuota = 541667
    const iva5 = ivaDesdeMontoLinea70_30(totalCuota, 5)
    const interes = 20000
    const ivaInteres = ivaDesdeInteresMoratorio(interes)
    const items: ItemFacturaPreimpresa[] = [
      {
        descripcion: "Cuota con mora",
        cantidad: 1,
        precioUnitario: totalCuota + interes + ivaInteres,
        exentas: totalCuota * 0.7,
        iva5,
        iva10: ivaInteres,
      },
    ]
    const t = totalesItemsPreimpresa(items)
    expect(t.subtotalExentas).toBeCloseTo(totalCuota * 0.7, 6)
    expect(t.subtotal5).toBeCloseTo(totalCuota * 0.3, 6)
    expect(t.subtotal10).toBeCloseTo(interes + ivaInteres, 6)
    // Exenta + Gravada5 + Gravada10 = importe total del ítem, sin sumar el IVA por separado.
    expect(t.subtotalExentas + t.subtotal5 + t.subtotal10).toBeCloseTo(t.importeTotal, 6)
  })
})
