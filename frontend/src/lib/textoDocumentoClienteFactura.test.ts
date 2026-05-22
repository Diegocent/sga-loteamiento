import { describe, it, expect } from "vitest"
import { textoDocumentoClienteFactura } from "./facturaGenerator"

describe("textoDocumentoClienteFactura", () => {
  it("prioriza RUC cuando viene guardado, aunque exista CI (sólo valor, sin etiqueta)", () => {
    expect(
      textoDocumentoClienteFactura({ cedula: "5123541", ruc: "5123541-3" }),
    ).toBe("5123541-3")
  })

  it("usa CI si no hay RUC (sólo valor)", () => {
    expect(textoDocumentoClienteFactura({ cedula: "5123541" })).toBe("5123541")
  })

  it("acepta alias ci cuando no hay cedula", () => {
    expect(textoDocumentoClienteFactura({ ci: "123", ruc: "" })).toBe("123")
  })

  it("solo RUC si no hay ci", () => {
    expect(textoDocumentoClienteFactura({ ruc: "800-1" })).toBe("800-1")
  })

  it("ignora ruc sólo espacios y cae en CI", () => {
    expect(textoDocumentoClienteFactura({ cedula: "1", ruc: "   " })).toBe("1")
  })

  it("vacío si no hay documento", () => {
    expect(textoDocumentoClienteFactura({})).toBe("")
  })

  it("opcionalmente incluye etiquetas para factura PDF no preimpresa", () => {
    expect(
      textoDocumentoClienteFactura({ cedula: "1", ruc: "2-3" }, { conEtiquetas: true }),
    ).toBe("R.U.C.: 2-3")
    expect(textoDocumentoClienteFactura({ cedula: "1" }, { conEtiquetas: true })).toBe(
      "C.I.: 1",
    )
  })
})
