/**
 * Geometría compartida entre el diseñador (FacturaTab) y el generador de PDF (facturaGenerator).
 *
 * Las posiciones de los bloques se guardan SIEMPRE en píxeles del lienzo `FACTURA_CANVAS_W × FACTURA_CANVAS_H`.
 * Cada copia (original / duplicado) tiene un tamaño físico configurable:
 *   anchoMm × copiaAltoMm (por defecto 21,2 cm × 15 cm).
 * La hoja PDF completa apila dos copias más el espacio entre ellas (gapMm):
 *     hojaAltoMm = copiaAltoMm × 2 + gapMm
 *
 * IMPORTANTE: el diseñador y el PDF usan EXACTAMENTE estas mismas conversiones para que mover 1 cm en el
 * diseñador equivalga a 1 cm en la impresión (sin factores de escala ocultos).
 */
export const FACTURA_CANVAS_W = 800;
export const FACTURA_CANVAS_H = 600;

/** Ancho por defecto de cada copia de factura (21,2 cm). */
export const FACTURA_ANCHO_MM_DEFAULT = 212;
/** Alto por defecto de cada copia de factura (15 cm). */
export const FACTURA_ALTO_COPIA_MM_DEFAULT = 150;

/** Alias histórico: ancho de hoja = ancho de copia. */
export const FACTURA_PAGE_MM_W = FACTURA_ANCHO_MM_DEFAULT;

/**
 * Alias histórico: alto de hoja con dos copias sin separación (15 cm × 2 = 30 cm).
 * Antes era 297 (A4). Código legacy que importe este símbolo sigue funcionando.
 */
export const FACTURA_PAGE_MM_H = FACTURA_ALTO_COPIA_MM_DEFAULT * 2;

export const FACTURA_ANCHO_CM_DEFAULT = FACTURA_ANCHO_MM_DEFAULT / 10;
export const FACTURA_ALTO_CM_DEFAULT = FACTURA_ALTO_COPIA_MM_DEFAULT / 10;

/** Tamaño de texto por defecto de los bloques en el diseñador y plantilla completa. */
export const FACTURA_FONT_SIZE_DEFAULT = 9;

export function normalizarFacturaAnchoMm(mm: number): number {
  const n = Number(mm);
  if (!Number.isFinite(n)) return FACTURA_ANCHO_MM_DEFAULT;
  return Math.max(80, Math.min(500, n));
}

export function normalizarFacturaAltoCopiaMm(mm: number): number {
  const n = Number(mm);
  if (!Number.isFinite(n)) return FACTURA_ALTO_COPIA_MM_DEFAULT;
  return Math.max(50, Math.min(400, n));
}

export function normalizarFacturaGapMm(gapMm: number): number {
  const g = Number.isFinite(gapMm) ? gapMm : 0;
  return Math.max(0, Math.min(200, g));
}

export function facturaAnchoMmDesdeCm(cm: number): number {
  const n = Number(cm);
  if (!Number.isFinite(n)) return FACTURA_ANCHO_MM_DEFAULT;
  return normalizarFacturaAnchoMm(n * 10);
}

export function facturaAltoCopiaMmDesdeCm(cm: number): number {
  const n = Number(cm);
  if (!Number.isFinite(n)) return FACTURA_ALTO_COPIA_MM_DEFAULT;
  return normalizarFacturaAltoCopiaMm(n * 10);
}

/** Alto (mm) de una copia de la factura. */
export function facturaCopiaAltoMm(altoMm: number): number {
  return normalizarFacturaAltoCopiaMm(altoMm);
}

/**
 * @deprecated Usar `facturaCopiaAltoMm`. En el modelo anterior devolvía (297 − gap) / 2 sobre A4;
 * ahora el alto de copia es configurable y no depende del gap.
 */
export function facturaSeccionAltoMm(gapMm: number, copiaAltoMm?: number): number {
  void gapMm;
  if (copiaAltoMm != null && Number.isFinite(copiaAltoMm)) {
    return facturaCopiaAltoMm(copiaAltoMm);
  }
  return FACTURA_ALTO_COPIA_MM_DEFAULT;
}

/** Alto total de la hoja PDF (dos copias + espacio entre ellas). */
export function facturaHojaAltoMm(copiaAltoMm: number, gapMm: number): number {
  const alto = facturaCopiaAltoMm(copiaAltoMm);
  const g = normalizarFacturaGapMm(gapMm);
  return alto * 2 + g;
}

/** px (lienzo) → mm (PDF) en el eje horizontal. */
export function facturaPxToMmX(
  px: number,
  anchoMm: number = FACTURA_ANCHO_MM_DEFAULT,
): number {
  const w = normalizarFacturaAnchoMm(anchoMm);
  return (Number(px) / FACTURA_CANVAS_W) * w;
}

/** px (lienzo) → mm (PDF) en el eje vertical (altura de una copia). */
export function facturaPxToMmY(
  px: number,
  copiaAltoMm: number = FACTURA_ALTO_COPIA_MM_DEFAULT,
): number {
  const alto = facturaCopiaAltoMm(copiaAltoMm);
  return (Number(px) / FACTURA_CANVAS_H) * alto;
}

/** mm (PDF) → px (lienzo) en el eje horizontal. */
export function facturaMmToPxX(
  mm: number,
  anchoMm: number = FACTURA_ANCHO_MM_DEFAULT,
): number {
  const w = normalizarFacturaAnchoMm(anchoMm);
  return (Number(mm) / w) * FACTURA_CANVAS_W;
}

/** mm (PDF) → px (lienzo) en el eje vertical (altura de una copia). */
export function facturaMmToPxY(
  mm: number,
  copiaAltoMm: number = FACTURA_ALTO_COPIA_MM_DEFAULT,
): number {
  const alto = facturaCopiaAltoMm(copiaAltoMm);
  if (alto <= 0) return 0;
  return (Number(mm) / alto) * FACTURA_CANVAS_H;
}

/** Bloque del personalizador de factura (canvas 800×600 px → mm en PDF). */
export type BloqueLayoutFactura = {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontWeight: "normal" | "bold";
  /**
   * Si es false, el PDF no dibuja este campo (útil si ya va impreso en el papel).
   * No cambia x/y: el bloque sigue ocupando el mismo lugar en el diseñador.
   * Por defecto true (layouts guardados sin esta propiedad se consideran imprimibles).
   */
  imprimirEnPdf?: boolean;
};

/** Normaliza bloques cargados desde API (compatibilidad con diseños viejos). */
export function normalizarBloqueFactura(b: BloqueLayoutFactura): BloqueLayoutFactura {
  return {
    ...b,
    imprimirEnPdf: b.imprimirEnPdf !== false,
  };
}

export function bloqueImprimeEnPdf(b: BloqueLayoutFactura): boolean {
  return b.imprimirEnPdf !== false;
}

/** Quita el bloque antiguo `marca_condicion` (tercera X); solo deben quedar contado y crédito. */
export function layoutSinMarcaCondicionLegacy(layout: BloqueLayoutFactura[]): BloqueLayoutFactura[] {
  return layout.filter((b) => b.id !== "marca_condicion");
}

/** Campos que `buildLayoutFieldValuesPreimpresa` rellena (ids = bloque.id). */
export const FACTURA_LAYOUT_CAMPOS: { id: string; label: string }[] = [
  { id: "razon_social", label: "Razón social" },
  { id: "ruc", label: "RUC (empresa)" },
  { id: "direccion", label: "Dirección (empresa)" },
  { id: "timbrado", label: "Timbrado" },
  { id: "numero", label: "N° factura" },
  { id: "fecha", label: "Fecha" },
  { id: "cliente", label: "Cliente" },
  { id: "cliente_direccion", label: "Dirección cliente" },
  { id: "cliente_documento", label: "CI / RUC cliente" },
  { id: "cliente_telefono", label: "Teléfono cliente" },
  { id: "marca_contado", label: "Marca contado (X)" },
  { id: "marca_credito", label: "Marca crédito (X)" },
  { id: "cantidad", label: "Cantidad" },
  { id: "concepto", label: "Concepto" },
  { id: "importe", label: "Importe (línea)" },
  { id: "exenta", label: "Exenta" },
  { id: "gravada_5", label: "Gravada 5 %" },
  { id: "gravada_10", label: "Gravada 10 %" },
  { id: "subtotal_exenta", label: "Subtotal exenta" },
  { id: "subtotal_gravada_5", label: "Subtotal grav. 5 %" },
  { id: "subtotal_gravada_10", label: "Subtotal grav. 10 %" },
  { id: "total_letras", label: "Total en letras" },
  { id: "total", label: "Total Gs." },
  { id: "iva_5", label: "Liquidación IVA 5 %" },
  { id: "iva_10", label: "Liquidación IVA 10 %" },
  { id: "total_iva", label: "Total liquidación IVA" },
  { id: "monto", label: "Monto / subtotal (legacy)" },
];

/** Posiciones de la plantilla completa (cm desde borde izquierdo / superior de cada copia). */
export const FACTURA_PLANTILLA_COMPLETA_CM: Record<
  string,
  { xCm: number; yCm: number; label: string }
> = {
  // Sección superior (fecha, datos del cliente, marcas de condición): 5mm más arriba que la
  // versión original (fecha yCm 4.2→3.7, cliente 4.7→4.2, dirección/documento/teléfono 5.15→4.65)
  // y luego 2mm más abajo (3.7→3.9, 4.2→4.4, 4.65→4.85), conservando el espaciado entre líneas.
  fecha: { xCm: 4.1, yCm: 3.9, label: "Fecha" },
  cliente: { xCm: 4.8, yCm: 4.4, label: "Cliente" },
  cliente_direccion: { xCm: 3.0, yCm: 4.85, label: "Dir. cliente" },
  marca_contado: { xCm: 16.7, yCm: 3.9, label: "X contado" },
  // X crédito: misma sección superior (2mm más a la derecha que contado desde el ajuste original).
  marca_credito: { xCm: 19.1, yCm: 3.9, label: "X crédito" },
  cliente_documento: { xCm: 15.8, yCm: 4.4, label: "CI/RUC" },
  cliente_telefono: { xCm: 15.8, yCm: 4.85, label: "Tel." },
  cantidad: { xCm: 1.8, yCm: 7.0, label: "Cant." },
  concepto: { xCm: 2.7, yCm: 7.0, label: "Concepto" },
  importe: { xCm: 12.3, yCm: 7.0, label: "Importe" },
  exenta: { xCm: 14.0, yCm: 7.0, label: "Exenta" },
  gravada_5: { xCm: 15.7, yCm: 7.0, label: "Grav.5%" },
  // Columna 10%, su subtotal y el total numérico: 2mm más a la derecha (17.5→17.7).
  gravada_10: { xCm: 17.7, yCm: 7.0, label: "Grav.10%" },
  subtotal_exenta: { xCm: 14.0, yCm: 10.6, label: "Subt.exenta" },
  subtotal_gravada_5: { xCm: 15.7, yCm: 10.6, label: "Subt.5%" },
  subtotal_gravada_10: { xCm: 17.7, yCm: 10.6, label: "Subt.10%" },
  total_letras: { xCm: 5.7, yCm: 11.7, label: "Total letras" },
  total: { xCm: 17.7, yCm: 11.7, label: "Total" },
  // Línea de liquidación de IVA (parte inferior): 4mm más abajo que la versión anterior (12.7→13.1).
  iva_5: { xCm: 5.2, yCm: 13.1, label: "IVA 5%" },
  iva_10: { xCm: 9.1, yCm: 13.1, label: "IVA 10%" },
  total_iva: { xCm: 14.3, yCm: 13.1, label: "Tot.IVA" },
};

const FACTURA_PLANTILLA_ESTILOS: Record<
  string,
  Pick<BloqueLayoutFactura, "width" | "height" | "fontSize" | "fontWeight"> &
    Partial<Pick<BloqueLayoutFactura, "imprimirEnPdf">>
> = {
  fecha: { width: 100, height: 22, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  cliente: { width: 280, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  cliente_direccion: { width: 300, height: 22, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  marca_contado: { width: 40, height: 28, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "bold" },
  marca_credito: { width: 40, height: 28, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "bold" },
  cliente_documento: { width: 120, height: 22, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  cliente_telefono: { width: 120, height: 22, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  cantidad: { width: 36, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  concepto: { width: 340, height: 48, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  // "Precio unitario"/importe de línea: no se imprime en la factura (queda como guía en el
  // diseñador); el cliente pidió quitarlo. Reactivable marcando "Imprimir en PDF" en la pestaña.
  importe: { width: 88, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal", imprimirEnPdf: false },
  exenta: { width: 72, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  gravada_5: { width: 72, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  gravada_10: { width: 64, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  subtotal_exenta: { width: 72, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "bold" },
  subtotal_gravada_5: { width: 72, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "bold" },
  subtotal_gravada_10: { width: 64, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "bold" },
  total_letras: { width: 420, height: 40, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  total: { width: 120, height: 32, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "bold" },
  iva_5: { width: 100, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  iva_10: { width: 100, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "normal" },
  total_iva: { width: 120, height: 24, fontSize: FACTURA_FONT_SIZE_DEFAULT, fontWeight: "bold" },
};

/** Construye la plantilla completa con posiciones en cm convertidas a px del lienzo. */
export function buildFacturaLayoutPlantillaCompleta(
  anchoMm: number = FACTURA_ANCHO_MM_DEFAULT,
  copiaAltoMm: number = FACTURA_ALTO_COPIA_MM_DEFAULT,
): BloqueLayoutFactura[] {
  return Object.entries(FACTURA_PLANTILLA_COMPLETA_CM).map(([id, pos]) => {
    const estilo = FACTURA_PLANTILLA_ESTILOS[id] ?? {
      width: 80,
      height: 24,
      fontSize: FACTURA_FONT_SIZE_DEFAULT,
      fontWeight: "normal" as const,
    };
    return {
      id,
      label: pos.label,
      // Sin redondear a px entero: con el lienzo de 800×600 cada px equivale a ~0,27mm, así que
      // redondear aquí introducía hasta medio milímetro de corrimiento respecto al cm/mm pedido.
      x: facturaMmToPxX(pos.xCm * 10, anchoMm),
      y: facturaMmToPxY(pos.yCm * 10, copiaAltoMm),
      ...estilo,
    };
  });
}

export const FACTURA_LAYOUT_BLOQUES_INICIALES: BloqueLayoutFactura[] =
  buildFacturaLayoutPlantillaCompleta();

export const FACTURA_LAYOUT_DATOS_PRUEBA: Record<string, string> = {
  razon_social: "EMPRESA DE PRUEBA S.A.",
  ruc: "80012345-6",
  direccion: "Av. Ejemplo 123, Asunción",
  timbrado: "12345678 Vig. 01/2024 - 12/2026",
  fecha: "05/04/2026",
  numero: "001-001-0000056",
  cliente: "Panchito Lopez",
  cliente_direccion: "Calle Falsa 123",
  cliente_documento: "1234567-8",
  cliente_telefono: "0981-000000",
  marca_contado: "",
  marca_credito: "X",
  cantidad: "1",
  concepto: "Pago de cuotas: nro 2 - mes Mayo 2026",
  importe: "Gs. 4.154.667",
  exenta: "Gs. 2.908.267",
  gravada_5: "Gs. 1.246.400",
  gravada_10: "Gs. 0",
  subtotal_exenta: "Gs. 2.908.267",
  subtotal_gravada_5: "Gs. 1.246.400",
  subtotal_gravada_10: "Gs. 0",
  total_letras: "cuatro millones ciento cincuenta y cuatro mil seiscientos sesenta y siete guaraníes",
  total: "Gs. 4.154.667",
  monto: "Gs. 4.154.667",
  iva_5: "Gs. 62.320",
  iva_10: "Gs. 0",
  total_iva: "Gs. 62.320",
};
