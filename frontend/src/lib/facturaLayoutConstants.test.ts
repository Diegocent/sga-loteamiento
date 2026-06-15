import { describe, expect, it } from "vitest"
import {
  FACTURA_CANVAS_W,
  FACTURA_CANVAS_H,
  FACTURA_ANCHO_MM_DEFAULT,
  FACTURA_ALTO_COPIA_MM_DEFAULT,
  FACTURA_PLANTILLA_COMPLETA_CM,
  buildFacturaLayoutPlantillaCompleta,
  facturaCopiaAltoMm,
  facturaHojaAltoMm,
  facturaPxToMmX,
  facturaPxToMmY,
  facturaMmToPxX,
  facturaMmToPxY,
} from "./facturaLayoutConstants"

describe("geometría de la factura (px ↔ mm)", () => {
  it("por defecto: ancho 21,2 cm y alto de copia 15 cm", () => {
    expect(FACTURA_ANCHO_MM_DEFAULT).toBe(212)
    expect(FACTURA_ALTO_COPIA_MM_DEFAULT).toBe(150)
  })

  it("el ancho completo del lienzo equivale al ancho configurado", () => {
    expect(facturaPxToMmX(FACTURA_CANVAS_W)).toBeCloseTo(FACTURA_ANCHO_MM_DEFAULT, 6)
  })

  it("mover 1 cm horizontal en el diseñador equivale a 10 mm en el PDF", () => {
    const pxPorCm = FACTURA_CANVAS_W / (FACTURA_ANCHO_MM_DEFAULT / 10)
    expect(facturaPxToMmX(pxPorCm)).toBeCloseTo(10, 6)
  })

  it("alto de cada copia es el configurado (no depende del gap)", () => {
    expect(facturaCopiaAltoMm(150)).toBe(150)
    expect(facturaCopiaAltoMm(150)).toBe(150)
  })

  it("alto de hoja = 2 copias + gap", () => {
    expect(facturaHojaAltoMm(150, 0)).toBe(300)
    expect(facturaHojaAltoMm(150, 20)).toBe(320)
  })

  it("el alto completo del lienzo equivale al alto de una copia", () => {
    expect(facturaPxToMmY(FACTURA_CANVAS_H, 150)).toBeCloseTo(150, 6)
  })

  it("conversión px ↔ mm es ida y vuelta consistente", () => {
    const ancho = 212
    const alto = 150
    for (const x of [0, 100, 380, 800]) {
      expect(facturaMmToPxX(facturaPxToMmX(x, ancho), ancho)).toBeCloseTo(x, 6)
    }
    for (const y of [0, 150, 300, 600]) {
      expect(facturaMmToPxY(facturaPxToMmY(y, alto), alto)).toBeCloseTo(y, 6)
    }
  })

  it("plantilla completa coloca campos en las posiciones en cm indicadas", () => {
    const layout = buildFacturaLayoutPlantillaCompleta()
    for (const bloque of layout) {
      const esperado = FACTURA_PLANTILLA_COMPLETA_CM[bloque.id]
      expect(esperado, `falta cm para ${bloque.id}`).toBeTruthy()
      expect(facturaPxToMmX(bloque.x, FACTURA_ANCHO_MM_DEFAULT)).toBeCloseTo(
        esperado.xCm * 10,
        0,
      )
      expect(facturaPxToMmY(bloque.y, FACTURA_ALTO_COPIA_MM_DEFAULT)).toBeCloseTo(
        esperado.yCm * 10,
        0,
      )
    }
  })
})
