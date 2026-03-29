import { describe, expect, it } from "vitest";
import { calcularTotalesComisiones, formatearTotalesComisiones } from "./comisionUtils";

describe("comisionUtils", () => {
  it("acumula totales por vendedor y ventas", () => {
    const comisiones = [
      { totalVendedor: 1000, ventas: [{ id: 1 }, { id: 2 }] },
      { totalVendedor: 500, ventas: [{ id: 3 }] },
    ];

    expect(calcularTotalesComisiones(comisiones)).toEqual({
      totalVendedor: 1500,
      totalGeneral: 1500,
      cantidadVendedores: 2,
      cantidadVentas: 3,
    });
  });

  it("formatea estructura de salida", () => {
    const data = formatearTotalesComisiones({
      totalVendedor: 1500,
      totalGeneral: 1500,
      cantidadVendedores: 2,
      cantidadVentas: 3,
    });

    expect(data.totalVendedor).toContain("1.500");
    expect(data.cantidadVentas).toBe(3);
  });
});
