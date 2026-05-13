import { describe, expect, it } from "vitest"
import { clienteFacturaDesdeApi } from "./clienteFacturaDesdeApi"

describe("clienteFacturaDesdeApi", () => {
  it("mapea Cliente.to_dict típico", () => {
    expect(
      clienteFacturaDesdeApi({
        id: 1,
        nombre: "Ana",
        apellido: "López",
        cedula: "1234567",
        ruc: "80011111-1",
        direccion_particular: "Calle 1",
        telefono_movil: "0981111222",
      }),
    ).toEqual({
      nombre: "Ana",
      apellido: "López",
      cedula: "1234567",
      ruc: "80011111-1",
      direccion: "Calle 1",
      telefono: "0981111222",
    })
  })

  it("prioriza móvil, luego particular, laboral y telefono genérico", () => {
    expect(
      clienteFacturaDesdeApi({
        nombre: "X",
        apellido: "Y",
        telefono_particular: "021111111",
      }).telefono,
    ).toBe("021111111")

    expect(
      clienteFacturaDesdeApi({
        nombre: "X",
        apellido: "Y",
        telefono_laboral: "021222222",
      }).telefono,
    ).toBe("021222222")

    expect(
      clienteFacturaDesdeApi({
        nombre: "X",
        apellido: "Y",
        telefono: "029333333",
      }).telefono,
    ).toBe("029333333")
  })

  it("usa dirección laboral si no hay particular ni direccion genérica", () => {
    expect(
      clienteFacturaDesdeApi({
        nombre: "Z",
        apellido: "W",
        direccion_laboral: "Oficina Centro",
      }).direccion,
    ).toBe("Oficina Centro")
  })

  it("acepta alias ci", () => {
    expect(
      clienteFacturaDesdeApi({
        nombre: "A",
        apellido: "B",
        ci: "999",
      }).cedula,
    ).toBe("999")
  })

  it("vacío si no hay cliente", () => {
    expect(clienteFacturaDesdeApi(null)).toEqual({ nombre: "", apellido: "" })
    expect(clienteFacturaDesdeApi(undefined)).toEqual({ nombre: "", apellido: "" })
  })
})
