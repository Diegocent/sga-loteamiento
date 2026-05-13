import { describe, expect, it } from "vitest";
import { generarConceptoCobranza, SUFIJO_PROPIEDAD_CONCEPTO } from "./cobranzaConcepto";

function conPropiedad(s: string): string {
  return `${s} — ${SUFIJO_PROPIEDAD_CONCEPTO}`;
}

const ventaBase = {
  cantidad_cuotas: 120,
  lote: {
    numero: 6,
    manzana: "I",
    fraccion_nombre: "Mediterraneo",
  },
};

describe("generarConceptoCobranza", () => {
  it("entrega: usa el formato 'Pago entrega inicial por el Lote ... Manzana ... Fracción ...'", () => {
    const texto = generarConceptoCobranza({
      cuotas: [{ id: "entrega", es_entrega: true, fecha_vencimiento: "2025-11-15" } as any],
      venta: ventaBase as any,
    });
    expect(texto).toBe(
      conPropiedad("Pago entrega inicial por el Lote 6 Manzana I Fracción Mediterraneo"),
    );
  });

  it("contado: 'Pago por el lote ...'", () => {
    const texto = generarConceptoCobranza({
      cuotas: [{ id: "contado", es_contado: true } as any],
      venta: { ...ventaBase, lote: { ...ventaBase.lote, numero: 3 } } as any,
    });
    expect(texto).toBe(conPropiedad("Pago por el lote 3 Manzana I Fracción Mediterraneo"));
  });

  it("cuota única: incluye n/total y mes MM/YYYY", () => {
    const texto = generarConceptoCobranza({
      cuotas: [{ numero_cuota: 1, fecha_vencimiento: "2025-11-10" } as any],
      venta: { ...ventaBase, lote: { ...ventaBase.lote, numero: 3 } } as any,
    });
    expect(texto).toBe(
      conPropiedad("Pago Cuota N° 1/120 Lote 3 Manzana I Fracción Mediterraneo mes 11/2025"),
    );
  });

  it("varias cuotas: lista N° con fecha y la cola Lote/Manzana/Fracción al final, sin 'mes'", () => {
    const texto = generarConceptoCobranza({
      cuotas: [
        { numero_cuota: 1, fecha_vencimiento: "2025-08-10" } as any,
        { numero_cuota: 2, fecha_vencimiento: "2025-09-10" } as any,
      ],
      venta: { ...ventaBase, lote: { ...ventaBase.lote, numero: 3 } } as any,
    });
    expect(texto).toBe(
      conPropiedad("Pago Cuotas N°1 del 08/2025, N°2 del 09/2025 Lote 3 Manzana I Fracción Mediterraneo"),
    );
  });

  it("varias cuotas con adelanto: agrega ' - adelanto cuota N' antes de la cola", () => {
    const texto = generarConceptoCobranza({
      cuotas: [
        { numero_cuota: 1, fecha_vencimiento: "2025-08-10" } as any,
        { numero_cuota: 2, fecha_vencimiento: "2025-09-10" } as any,
      ],
      venta: { ...ventaBase, lote: { ...ventaBase.lote, numero: 3 } } as any,
      montoAdelantado: 100000,
      numeroAdelantoObjetivo: 3,
    });
    expect(texto).toBe(
      conPropiedad(
        "Pago Cuotas N°1 del 08/2025, N°2 del 09/2025 - adelanto cuota 3 Lote 3 Manzana I Fracción Mediterraneo",
      ),
    );
  });

  it("refuerzo único: 'Pago Refuerzo N° 1 Lote ... mes MM/YYYY'", () => {
    const texto = generarConceptoCobranza({
      cuotas: [
        {
          numero_cuota: 1,
          es_refuerzo: true,
          fecha_vencimiento: "2026-12-31",
          id: "refuerzo-pendiente-1",
        } as any,
      ],
      venta: { ...ventaBase, lote: { ...ventaBase.lote, numero: 3 } } as any,
    });
    expect(texto).toBe(
      conPropiedad("Pago Refuerzo N° 1 Lote 3 Manzana I Fracción Mediterraneo mes 12/2026"),
    );
  });

  it("mezcla cuotas y refuerzos: junta los bloques con ' y ' y la cola al final", () => {
    const texto = generarConceptoCobranza({
      cuotas: [
        { numero_cuota: 1, fecha_vencimiento: "2025-08-10" } as any,
        {
          numero_cuota: 1,
          es_refuerzo: true,
          fecha_vencimiento: "2025-12-31",
          id: "refuerzo-pendiente-1",
        } as any,
      ],
      venta: { ...ventaBase, lote: { ...ventaBase.lote, numero: 3 } } as any,
    });
    expect(texto).toBe(
      conPropiedad("Pago Cuota N°1 del 08/2025 y Refuerzo N°1 del 12/2025 Lote 3 Manzana I Fracción Mediterraneo"),
    );
  });

  it("entrega + cuota: arma 'Pago Entrega inicial y Cuota N°...'", () => {
    const texto = generarConceptoCobranza({
      cuotas: [
        { id: "entrega", es_entrega: true, fecha_vencimiento: "2025-08-01" } as any,
        { numero_cuota: 1, fecha_vencimiento: "2025-09-01" } as any,
      ],
      venta: { ...ventaBase, lote: { ...ventaBase.lote, numero: 3 } } as any,
    });
    expect(texto).toBe(
      conPropiedad("Pago Entrega inicial y Cuota N°1 del 09/2025 Lote 3 Manzana I Fracción Mediterraneo"),
    );
  });

  it("sin lote: omite la cola pero mantiene el resto del concepto", () => {
    const texto = generarConceptoCobranza({
      cuotas: [{ numero_cuota: 1, fecha_vencimiento: "2025-11-10" } as any],
      venta: { cantidad_cuotas: 12 } as any,
    });
    expect(texto).toBe(conPropiedad("Pago Cuota N° 1/12 mes 11/2025"));
  });
});
