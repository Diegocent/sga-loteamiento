import { describe, expect, it } from "vitest";
import { saldoTotalOperacion } from "./cobranzaSaldo";

describe("saldoTotalOperacion", () => {
  it("prioriza venta.saldo_operacion_servidor cuando viene del backend", () => {
    const v = {
      saldo_operacion_servidor: 1_234_567,
      cuotas: [
        {
          estado: "Pendiente",
          saldo: 999_999_999,
          total: 999_999_999,
        },
      ],
      cantidad_refuerzos: 5,
      cantidad_refuerzos_pagados: 0,
      refuerzo: 500_000,
      iva_porcentaje: 5,
    };
    expect(saldoTotalOperacion(v)).toBe(1_234_567);
  });

  it("sin saldo_servidor suma líneas Pendiente/Vencida como antes", () => {
    const v = {
      cuotas: [
        { estado: "Pendiente", saldo: 400_000, total: 400_000 },
        { estado: "Pagada", saldo: 0, total: 400_000 },
      ],
      cantidad_refuerzos: 0,
      cantidad_refuerzos_pagados: 0,
      refuerzo: 0,
      iva_porcentaje: 5,
    };
    expect(saldoTotalOperacion(v)).toBe(400_000);
  });
});
