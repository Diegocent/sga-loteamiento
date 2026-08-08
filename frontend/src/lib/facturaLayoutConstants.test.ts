import { describe, expect, it } from "vitest"
import {
  FACTURA_CANVAS_W,
  FACTURA_CANVAS_H,
  FACTURA_ANCHO_MM_DEFAULT,
  FACTURA_ALTO_COPIA_MM_DEFAULT,
  FACTURA_PLANTILLA_COMPLETA_CM,
  buildFacturaLayoutPlantillaCompleta,
  bloqueImprimeEnPdf,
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

  it("plantilla completa coloca campos en las posiciones en cm indicadas (sin redondeo a px)", () => {
    // Antes `buildFacturaLayoutPlantillaCompleta` redondeaba x/y a px entero, lo que introducía
    // hasta ~0,27mm de error (1px a 800px/212mm). Ahora se guarda en float y debe ser exacto.
    const layout = buildFacturaLayoutPlantillaCompleta()
    for (const bloque of layout) {
      const esperado = FACTURA_PLANTILLA_COMPLETA_CM[bloque.id]
      expect(esperado, `falta cm para ${bloque.id}`).toBeTruthy()
      expect(facturaPxToMmX(bloque.x, FACTURA_ANCHO_MM_DEFAULT)).toBeCloseTo(esperado.xCm * 10, 6)
      expect(facturaPxToMmY(bloque.y, FACTURA_ALTO_COPIA_MM_DEFAULT)).toBeCloseTo(
        esperado.yCm * 10,
        6,
      )
    }
  })

  it("posiciones actualizadas: sección superior 5mm más arriba, X crédito +2mm a la derecha, línea de IVA 4mm más abajo", () => {
    expect(FACTURA_PLANTILLA_COMPLETA_CM.marca_credito.xCm).toBeCloseTo(19.1, 6)

    expect(FACTURA_PLANTILLA_COMPLETA_CM.iva_5.yCm).toBeCloseTo(13.1, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.iva_10.yCm).toBeCloseTo(13.1, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.total_iva.yCm).toBeCloseTo(13.1, 6)
  })

  it("sección superior bajada 2mm adicionales (fecha, cliente, dirección, marcas, CI/RUC, teléfono)", () => {
    expect(FACTURA_PLANTILLA_COMPLETA_CM.fecha.yCm).toBeCloseTo(3.9, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.cliente.yCm).toBeCloseTo(4.4, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.cliente_direccion.yCm).toBeCloseTo(4.85, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.cliente_documento.yCm).toBeCloseTo(4.4, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.cliente_telefono.yCm).toBeCloseTo(4.85, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.marca_contado.yCm).toBeCloseTo(3.9, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.marca_credito.yCm).toBeCloseTo(3.9, 6)
  })

  it("columna 10% (ítem, subtotal y total numérico) corrida 2mm a la derecha", () => {
    expect(FACTURA_PLANTILLA_COMPLETA_CM.gravada_10.xCm).toBeCloseTo(17.7, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.subtotal_gravada_10.xCm).toBeCloseTo(17.7, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.total.xCm).toBeCloseTo(17.7, 6)
    // El total en letras y el resto de columnas no deben moverse.
    expect(FACTURA_PLANTILLA_COMPLETA_CM.total_letras.xCm).toBeCloseTo(5.7, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.exenta.xCm).toBeCloseTo(14.0, 6)
    expect(FACTURA_PLANTILLA_COMPLETA_CM.gravada_5.xCm).toBeCloseTo(15.7, 6)
  })

  it('el bloque "importe" (precio unitario/línea) no se imprime por defecto en la plantilla completa', () => {
    const layout = buildFacturaLayoutPlantillaCompleta()
    const importe = layout.find((b) => b.id === "importe")
    expect(importe).toBeTruthy()
    expect(bloqueImprimeEnPdf(importe!)).toBe(false)
    // El resto de los bloques sigue imprimiéndose normalmente.
    const total = layout.find((b) => b.id === "total")
    expect(bloqueImprimeEnPdf(total!)).toBe(true)
  })
})
