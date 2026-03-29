import React from "react"
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { DatosPago } from "./DatosPago"

vi.mock("./DialogCuotas", () => ({
  DialogCuotas: () => <div data-testid="dialog-cuotas" />,
}))

vi.mock("@/services/api", () => ({
  apiService: {
    getCobradores: vi.fn().mockResolvedValue([]),
  },
}))

describe("DatosPago", () => {
  it("requiere cuotas seleccionadas para usar adelanto", () => {
    render(
      <DatosPago
        clienteData={{ nombre: "Mica", apellido: "Acosta" }}
        ventaData={{ cuotas: [] }}
        cuotasSeleccionadas={[]}
        datosPago={{
          fecha_cobro: "2026-03-23",
          cobrador_id: "oficina",
          concepto: "",
          tipo_pago: "adelantado",
          monto_adelantado: 10000,
        }}
        onDatosPagoChange={vi.fn()}
        onSeleccionCuotas={vi.fn()}
        totales={{ cuotas: 0, totalCobrar: 0 }}
        nuevoSaldo={100000}
      />,
    )

    const msg = screen.getByText(
      /primero seleccione al menos una cuota mensual en "Consulta de Vencimientos"/i,
    )
    expect(msg).toBeTruthy()
  })
})
