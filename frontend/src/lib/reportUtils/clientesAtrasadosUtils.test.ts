import { describe, expect, it } from "vitest";
import { calcularTotalesClientesAtrasados, formatearTotalesClientesAtrasados } from "./clientesAtrasadosUtils";

describe("clientesAtrasadosUtils", () => {
  it("calcula sumatorias y cantidad de clientes", () => {
    const clientes = [
      { importeCuotas: 100, intereses: 10, totalDeuda: 110, atraso: 5 },
      { importeCuotas: 200, intereses: 20, totalDeuda: 220, atraso: 15 },
    ];

    expect(calcularTotalesClientesAtrasados(clientes)).toEqual({
      totalImporteCuotas: 300,
      totalIntereses: 30,
      totalDeuda: 330,
      cantidadClientes: 2,
      totalDiasAtraso: 20,
    });
  });

  it("calcula promedio de días de atraso", () => {
    const formateado = formatearTotalesClientesAtrasados({
      totalImporteCuotas: 300,
      totalIntereses: 30,
      totalDeuda: 330,
      cantidadClientes: 2,
      totalDiasAtraso: 21,
    });

    expect(formateado.promedioDiasAtraso).toBe(11);
  });
});
