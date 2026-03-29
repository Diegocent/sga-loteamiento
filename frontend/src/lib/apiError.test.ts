import { describe, it, expect } from "vitest"
import { getApiErrorMessage } from "./apiError"

describe("getApiErrorMessage", () => {
  it("usa fallback cuando error es null o undefined", () => {
    expect(getApiErrorMessage(null, "F")).toBe("F")
    expect(getApiErrorMessage(undefined, "F")).toBe("F")
  })

  it("usa Error.message", () => {
    expect(getApiErrorMessage(new Error("Sesión expirada"))).toBe("Sesión expirada")
  })

  it("usa error.body.error (ApiService)", () => {
    const err = Object.assign(new Error("genérico"), {
      body: { error: "Cédula duplicada" },
    })
    expect(getApiErrorMessage(err)).toBe("Cédula duplicada")
  })

  it("usa error.body.message si no hay error", () => {
    const err = Object.assign(new Error(""), {
      body: { message: "Validación fallida" },
    })
    expect(getApiErrorMessage(err)).toBe("Validación fallida")
  })

  it("aplana error.body.errors", () => {
    const err = Object.assign(new Error(""), {
      body: { errors: { cedula: ["Ya existe"], nombre: "Requerido" } },
    })
    expect(getApiErrorMessage(err)).toBe("Ya existe; Requerido")
  })

  it("usa response.data.error (Axios)", () => {
    const err = { message: "fail", response: { data: { error: "No autorizado" } } }
    expect(getApiErrorMessage(err)).toBe("No autorizado")
  })

  it("usa response.data.errors", () => {
    const err = {
      response: { data: { errors: { x: ["a"], y: "b" } } },
    }
    expect(getApiErrorMessage(err)).toBe("a; b")
  })

  it("string plano", () => {
    expect(getApiErrorMessage("timeout")).toBe("timeout")
  })
})
