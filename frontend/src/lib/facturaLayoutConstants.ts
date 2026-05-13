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

export const FACTURA_LAYOUT_BLOQUES_INICIALES: BloqueLayoutFactura[] = [
  { id: "razon_social", label: "Razón Social", x: 28, y: 10, width: 340, height: 34, fontSize: 20, fontWeight: "bold" },
  { id: "ruc", label: "RUC", x: 392, y: 10, width: 188, height: 26, fontSize: 14, fontWeight: "normal" },
  { id: "direccion", label: "Dirección", x: 28, y: 44, width: 340, height: 26, fontSize: 12, fontWeight: "normal" },
  { id: "timbrado", label: "Timbrado", x: 392, y: 38, width: 210, height: 32, fontSize: 11, fontWeight: "normal" },
  { id: "fecha", label: "Fecha", x: 618, y: 10, width: 158, height: 24, fontSize: 12, fontWeight: "normal" },
  { id: "numero", label: "N° Factura", x: 618, y: 36, width: 158, height: 26, fontSize: 13, fontWeight: "bold" },
  { id: "cliente", label: "Cliente", x: 28, y: 78, width: 300, height: 26, fontSize: 14, fontWeight: "normal" },
  { id: "cliente_direccion", label: "Dir. cliente", x: 28, y: 104, width: 300, height: 22, fontSize: 10, fontWeight: "normal" },
  { id: "cliente_documento", label: "CI/RUC", x: 340, y: 78, width: 200, height: 24, fontSize: 11, fontWeight: "normal" },
  { id: "cliente_telefono", label: "Tel.", x: 340, y: 102, width: 200, height: 22, fontSize: 10, fontWeight: "normal" },
  { id: "marca_contado", label: "X contado", x: 668, y: 74, width: 48, height: 36, fontSize: 18, fontWeight: "bold" },
  { id: "marca_credito", label: "X crédito", x: 728, y: 74, width: 48, height: 36, fontSize: 18, fontWeight: "bold" },
  { id: "cantidad", label: "Cant.", x: 20, y: 142, width: 40, height: 28, fontSize: 14, fontWeight: "normal" },
  { id: "concepto", label: "Concepto", x: 66, y: 136, width: 352, height: 58, fontSize: 12, fontWeight: "normal" },
  { id: "importe", label: "Importe", x: 428, y: 142, width: 102, height: 28, fontSize: 11, fontWeight: "normal" },
  { id: "exenta", label: "Exenta", x: 536, y: 142, width: 96, height: 28, fontSize: 11, fontWeight: "normal" },
  { id: "gravada_5", label: "Grav.5%", x: 636, y: 142, width: 86, height: 28, fontSize: 11, fontWeight: "normal" },
  { id: "gravada_10", label: "Grav.10%", x: 726, y: 142, width: 54, height: 28, fontSize: 9, fontWeight: "normal" },
  { id: "subtotal_exenta", label: "Subt.exenta", x: 536, y: 206, width: 96, height: 28, fontSize: 11, fontWeight: "bold" },
  { id: "subtotal_gravada_5", label: "Subt.5%", x: 636, y: 206, width: 86, height: 28, fontSize: 11, fontWeight: "bold" },
  { id: "subtotal_gravada_10", label: "Subt.10%", x: 726, y: 206, width: 54, height: 28, fontSize: 9, fontWeight: "bold" },
  { id: "total_letras", label: "Total letras", x: 24, y: 248, width: 520, height: 48, fontSize: 9, fontWeight: "normal" },
  { id: "total", label: "Total", x: 588, y: 258, width: 188, height: 38, fontSize: 18, fontWeight: "bold" },
  { id: "iva_5", label: "IVA 5%", x: 72, y: 312, width: 128, height: 30, fontSize: 11, fontWeight: "normal" },
  { id: "iva_10", label: "IVA 10%", x: 268, y: 312, width: 128, height: 30, fontSize: 11, fontWeight: "normal" },
  { id: "total_iva", label: "Tot.IVA", x: 464, y: 312, width: 148, height: 30, fontSize: 11, fontWeight: "bold" },
];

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
