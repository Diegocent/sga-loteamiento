import { describe, expect, it } from "vitest";
import { calcularTotalesEstadoCuenta, formatearTotalesEstadoCuenta } from "./estadoCuentaUtils";

describe("estadoCuentaUtils", () => {
  it("calcula totales de cuotas pagadas y adeudadas", () => {
    const cuotas = [
      { importe: 100, interes: 10, descuento: 0, total: 110, fechaPago: "2026-01-10", saldo: 0 },
      { importe: 200, interes: 20, descuento: 5, total: 220, fechaPago: null, saldo: 220 },
    ];

    const totales = calcularTotalesEstadoCuenta(cuotas);
    expect(totales).toEqual({
      totalImporte: 300,
      totalInteres: 30,
      totalDescuento: 5,
      totalCuotas: 330,
      totalPagado: 110,
      totalAdeudado: 220,
    });
  });

  it("formatea totales sin fallar", () => {
    const formateado = formatearTotalesEstadoCuenta({
      totalImporte: 1000,
      totalInteres: 100,
      totalDescuento: 50,
      totalCuotas: 1050,
      totalPagado: 500,
      totalAdeudado: 550,
    });

    expect(formateado.importe).toContain("1.000");
    expect(formateado.pagado).toContain("500");
  });
});
