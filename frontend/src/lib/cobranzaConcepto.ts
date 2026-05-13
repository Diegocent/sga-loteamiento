/**
 * Generación del texto de "Concepto" mostrado e impreso en una cobranza.
 *
 * Reglas (acordadas con el usuario):
 * - Entrega:  "Pago entrega inicial por el Lote X Manzana Y Fracción Z"
 * - Contado:  "Pago por el lote X Manzana Y Fracción Z"
 * - Cuota única:
 *     "Pago Cuota N° n/total Lote X Manzana Y Fracción Z mes MM/YYYY"
 * - Múltiples cuotas (solo cuotas, sin entrega ni refuerzos):
 *     "Pago Cuotas N°1 del 08/2025, N°2 del 09/2025 Lote X Manzana Y Fracción Z"
 *     (sin "mes" al final; mes se incluye junto a cada N°)
 *   Si hay adelanto: " - adelanto cuota N" entre la lista y "Lote".
 * - Refuerzos: misma lógica que cuotas pero con "Refuerzo/Refuerzos".
 * - Mezclas (cuotas + refuerzos / con entrega): se concatenan los bloques con " y "
 *   y la cola "Lote X Manzana Y Fracción Z" aparece una sola vez al final.
 * - Siempre termina en: Propiedad del Sr. Antonio Mendieta.
 */

export const SUFIJO_PROPIEDAD_CONCEPTO = "Propiedad del Sr. Antonio Mendieta";

function aplicarSufijoPropiedad(concepto: string): string {
  const base = concepto.trim();
  if (!base) return "";
  if (base.endsWith(SUFIJO_PROPIEDAD_CONCEPTO)) return base;
  return `${base} — ${SUFIJO_PROPIEDAD_CONCEPTO}`;
}
export interface CuotaConcepto {
  id?: number | string;
  numero_cuota?: number | string;
  fecha_vencimiento?: string | null;
  es_entrega?: boolean;
  es_refuerzo?: boolean;
  es_contado?: boolean;
}

export interface VentaConcepto {
  cantidad_cuotas?: number | null;
  lote?:
    | {
        numero?: number | string | null;
        lote?: number | string | null;
        manzana?: number | string | null;
        fraccion_nombre?: string | null;
      }
    | null;
}

function parseFechaLocal(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const s = String(iso).split("T")[0];
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function mmYYYY(iso: string | null | undefined): string {
  const d = parseFechaLocal(iso);
  if (!d) return "";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = String(d.getFullYear());
  return `${mm}/${yyyy}`;
}

function colaUbicacion(venta: VentaConcepto | null | undefined): string {
  const lote = venta?.lote || ({} as any);
  const numLote = lote.numero ?? lote.lote ?? "";
  const mz = lote.manzana ?? "";
  const fr = lote.fraccion_nombre ?? "";
  const partes: string[] = [];
  if (numLote !== "" && numLote != null) partes.push(`Lote ${numLote}`);
  if (mz !== "" && mz != null) partes.push(`Manzana ${mz}`);
  if (fr !== "" && fr != null) partes.push(`Fracción ${fr}`);
  return partes.join(" ");
}

function listaConFechas(items: CuotaConcepto[]): string {
  return items
    .filter((c) => c && c.numero_cuota != null)
    .map((c) => {
      const mes = mmYYYY(c.fecha_vencimiento);
      return mes ? `N°${c.numero_cuota} del ${mes}` : `N°${c.numero_cuota}`;
    })
    .join(", ");
}

interface BuildConceptoParams {
  cuotas: CuotaConcepto[];
  venta?: VentaConcepto | null;
  montoAdelantado?: number;
  numeroAdelantoObjetivo?: number | string | null;
}

export function generarConceptoCobranza({
  cuotas,
  venta,
  montoAdelantado = 0,
  numeroAdelantoObjetivo = null,
}: BuildConceptoParams): string {
  const items = (cuotas || []).filter(Boolean);
  if (items.length === 0) return "";

  const cola = colaUbicacion(venta);

  // Contado: "Pago por el lote X Manzana Y Fracción Z"
  if (items.some((c) => c.es_contado || c.id === "contado")) {
    return aplicarSufijoPropiedad(
      cola ? `Pago por el ${cola.replace(/^Lote/, "lote")}` : "Pago al contado",
    );
  }

  const entregas = items.filter((c) => c.es_entrega || c.id === "entrega");
  const refuerzos = items.filter(
    (c) =>
      !(c.es_entrega || c.id === "entrega") &&
      !(c.es_contado || c.id === "contado") &&
      (c.es_refuerzo === true || (typeof c.id === "string" && c.id.startsWith("refuerzo"))),
  );
  const cuotasMensuales = items.filter(
    (c) =>
      !(c.es_entrega || c.id === "entrega") &&
      !(c.es_contado || c.id === "contado") &&
      !refuerzos.includes(c),
  );

  // Caso especial 1: solo entrega.
  if (entregas.length > 0 && cuotasMensuales.length === 0 && refuerzos.length === 0) {
    return aplicarSufijoPropiedad(cola ? `Pago entrega inicial por el ${cola}` : "Pago entrega inicial");
  }

  // Construir bloques de cuotas y refuerzos.
  const bloques: string[] = [];

  if (entregas.length > 0) {
    bloques.push("Entrega inicial");
  }

  if (cuotasMensuales.length === 1 && refuerzos.length === 0 && entregas.length === 0) {
    const c = cuotasMensuales[0];
    const total = Number(venta?.cantidad_cuotas) || 0;
    const numStr = total > 0 ? `${c.numero_cuota}/${total}` : `${c.numero_cuota}`;
    const mes = mmYYYY(c.fecha_vencimiento);
    let texto = `Pago Cuota N° ${numStr}`;
    if (cola) texto += ` ${cola}`;
    if (mes) texto += ` mes ${mes}`;
    return aplicarSufijoPropiedad(texto);
  }

  if (refuerzos.length === 1 && cuotasMensuales.length === 0 && entregas.length === 0) {
    const r = refuerzos[0];
    const mes = mmYYYY(r.fecha_vencimiento);
    let texto = `Pago Refuerzo N° ${r.numero_cuota}`;
    if (cola) texto += ` ${cola}`;
    if (mes) texto += ` mes ${mes}`;
    return aplicarSufijoPropiedad(texto);
  }

  if (cuotasMensuales.length > 0) {
    const lista = listaConFechas(cuotasMensuales);
    const titulo = cuotasMensuales.length === 1 ? "Cuota" : "Cuotas";
    bloques.push(`${titulo} ${lista}`);
  }

  if (refuerzos.length > 0) {
    const lista = listaConFechas(refuerzos);
    const titulo = refuerzos.length === 1 ? "Refuerzo" : "Refuerzos";
    bloques.push(`${titulo} ${lista}`);
  }

  let texto = `Pago ${bloques.join(" y ")}`;

  if (
    montoAdelantado &&
    Number(montoAdelantado) > 0 &&
    numeroAdelantoObjetivo != null &&
    numeroAdelantoObjetivo !== ""
  ) {
    texto += ` - adelanto cuota ${numeroAdelantoObjetivo}`;
  }

  if (cola) texto += ` ${cola}`;

  return aplicarSufijoPropiedad(texto);
}
