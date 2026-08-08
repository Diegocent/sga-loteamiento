// Generador de facturas con medidas estándar
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency, parseLocalDate } from "./utils";
import { format } from "date-fns";
import logoImage from "@/assets/logo.png";
import { logger } from "./logger";
import { apiService } from "@/services/api";
import type { BloqueLayoutFactura } from "./facturaLayoutConstants";
import {
  bloqueImprimeEnPdf,
  layoutSinMarcaCondicionLegacy,
  normalizarBloqueFactura,
  FACTURA_CANVAS_W,
  FACTURA_CANVAS_H,
  FACTURA_ANCHO_MM_DEFAULT,
  FACTURA_ALTO_COPIA_MM_DEFAULT,
  facturaAnchoMmDesdeCm,
  facturaAltoCopiaMmDesdeCm,
  facturaCopiaAltoMm,
  facturaHojaAltoMm,
  normalizarFacturaGapMm,
} from "./facturaLayoutConstants";

export type { BloqueLayoutFactura } from "./facturaLayoutConstants";
export {
  FACTURA_LAYOUT_BLOQUES_INICIALES,
  FACTURA_LAYOUT_CAMPOS,
  FACTURA_LAYOUT_DATOS_PRUEBA,
  bloqueImprimeEnPdf,
  normalizarBloqueFactura,
  layoutSinMarcaCondicionLegacy,
} from "./facturaLayoutConstants";

// Medidas estándar de factura (80mm x 297mm - tamaño ticket)
const FACTURA_WIDTH = 80; // mm
const FACTURA_HEIGHT = 297; // mm

// Datos de la empresa
const EMPRESA = {
  nombre: "SERINMSA Inmobiliaria",
  direccion: "Alberdi 678 e/ Haedo y Gral. Diaz",
  telefono: "Tel.: (021) 490 393/4",
  fax: "Fax: (021) 446 330",
  ciudad: "Asunción - Paraguay",
  ruc: "80014545-3", // RUC de la empresa
  timbrado: "17642190",
  fechaInicioVigencia: "20/11/2024",
  fechaFinVigencia: "30/11/2025"
};

// Colores corporativos
const COLORS = {
  primary: "#0891b2",
  secondary: "#06b6d4",
  text: "#1f2937",
  lightGray: "#f3f4f6",
};

// Función helper para previsualizar el PDF en el diálogo modal global
async function previewAndSavePDF(doc: jsPDF, filename: string) {
  logger.info(`Iniciando generación de PDF: ${filename}`);
  try {
    const pdfBlob = doc.output("blob");
    logger.info(`PDF generado exitosamente, tamaño: ${pdfBlob.size} bytes`, { filename, size: pdfBlob.size });
    const { openPdfPreview } = await import("@/store/pdfPreviewStore");
    openPdfPreview(pdfBlob, filename);
  } catch (error: unknown) {
    const err = error as Error;
    logger.error(`Error al generar/abrir PDF: ${err.message}`, {
      filename,
      error: String(error),
      stack: err.stack,
    });
    throw error;
  }
}

// Función para convertir imagen a base64
function getLogoBase64(): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } else {
        reject(new Error("No se pudo crear contexto del canvas"));
      }
    };
    img.onerror = reject;
    // Intentar cargar desde assets
    try {
      img.src = logoImage;
    } catch {
      // Si falla, usar placeholder
      resolve("");
    }
  });
}

// Función para agregar header de factura
async function addFacturaHeader(doc: jsPDF, numeroFactura: string) {
  let yPos = 10;
  
  try {
    const logoBase64 = await getLogoBase64();
    if (logoBase64) {
      doc.addImage(logoBase64, "PNG", 10, yPos, 20, 20);
      yPos += 25;
    }
  } catch {
    // Fallback: usar placeholder
    doc.setFillColor(COLORS.primary);
    doc.rect(10, yPos, 20, 20, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.text("S", 18, yPos + 12);
    yPos += 25;
  }

  // Información de la empresa
  doc.setTextColor(COLORS.text);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(EMPRESA.nombre, 10, yPos);
  yPos += 5;
  
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(EMPRESA.direccion, 10, yPos);
  yPos += 4;
  doc.text(EMPRESA.telefono, 10, yPos);
  yPos += 4;
  doc.text(`RUC: ${EMPRESA.ruc}`, 10, yPos);
  yPos += 6;

  // Número de factura
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text(`FACTURA N° ${numeroFactura}`, 10, yPos, { align: "center" });
  yPos += 6;

  return yPos;
}

// Generar factura de cobro
export async function generarFacturaCobro(datos: {
  numeroFactura: string;
  numeroRecibo: string;
  fecha: string;
  cliente: {
    nombre: string;
    apellido: string;
    cedula: string;
    ruc?: string;
    direccion?: string;
  };
  venta: {
    numeroVenta: string;
    fraccion?: string;
    manzana?: string;
    lote?: string;
  };
  items: Array<{
    concepto: string;
    cantidad: number;
    precioUnitario: number;
    subtotal: number;
  }>;
  subtotal: number;
  iva: number;
  interes: number;
  descuento: number;
  total: number;
  formaPago?: string;
}) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [FACTURA_WIDTH, FACTURA_HEIGHT],
  });

  let yPos = await addFacturaHeader(doc, datos.numeroFactura);

  // Información del cliente
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("CLIENTE:", 10, yPos);
  yPos += 5;
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`${datos.cliente.nombre} ${datos.cliente.apellido}`, 10, yPos);
  yPos += 4;
  const lineaDocCliente = textoDocumentoClienteFactura(datos.cliente, { conEtiquetas: true });
  if (lineaDocCliente) {
    doc.text(lineaDocCliente, 10, yPos);
    yPos += 4;
  }
  if (datos.cliente.direccion) {
    yPos += 4;
    doc.text(datos.cliente.direccion, 10, yPos);
  }
  yPos += 6;

  // Información de la venta
  if (datos.venta.numeroVenta) {
    doc.setFontSize(8);
    doc.text(`Venta: ${datos.venta.numeroVenta}`, 10, yPos);
    if (datos.venta.fraccion && datos.venta.manzana && datos.venta.lote) {
      yPos += 4;
      doc.text(
        `Fracción ${datos.venta.fraccion} - Mz ${datos.venta.manzana} - Lote ${datos.venta.lote}`,
        10,
        yPos
      );
    }
    yPos += 6;
  }

  // Fecha
  doc.text(`Fecha: ${format(parseLocalDate(datos.fecha) || new Date(datos.fecha), "dd/MM/yyyy")}`, 10, yPos);
  yPos += 6;

  // Tabla de items
  const tableData = datos.items.map((item) => [
    item.concepto.substring(0, 20), // Limitar longitud
    formatCurrency(item.precioUnitario),
    formatCurrency(item.subtotal),
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Concepto", "Precio", "Total"]],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold", fontSize: 7 },
    bodyStyles: { fontSize: 7 },
    columnStyles: {
      0: { cellWidth: 35 },
      1: { cellWidth: 20, halign: "right" },
      2: { cellWidth: 20, halign: "right" },
    },
    margin: { left: 10, right: 10 },
  });

  const finalY = (doc as any).lastAutoTable?.finalY || yPos + 20;

  // Totales
  yPos = finalY + 5;
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  
  doc.text("Subtotal:", 10, yPos);
  doc.text(formatCurrency(datos.subtotal), 60, yPos, { align: "right" });
  yPos += 5;

  if (datos.iva > 0) {
    doc.text("IVA:", 10, yPos);
    doc.text(formatCurrency(datos.iva), 60, yPos, { align: "right" });
    yPos += 5;
  }

  if (datos.interes > 0) {
    doc.text("Interés:", 10, yPos);
    doc.text(formatCurrency(datos.interes), 60, yPos, { align: "right" });
    yPos += 5;
  }

  if (datos.descuento > 0) {
    doc.text("Descuento:", 10, yPos);
    doc.text(`-${formatCurrency(datos.descuento)}`, 60, yPos, { align: "right" });
    yPos += 5;
  }

  doc.setFontSize(10);
  doc.text("TOTAL:", 10, yPos);
  doc.text(formatCurrency(datos.total), 60, yPos, { align: "right" });
  yPos += 8;

  // Forma de pago
  if (datos.formaPago) {
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text(`Forma de pago: ${datos.formaPago}`, 10, yPos);
    yPos += 5;
  }

  // Pie de página
  doc.setFontSize(7);
  doc.text("Gracias por su pago", 10, FACTURA_HEIGHT - 15, { align: "center" });
  doc.text(`Recibo N°: ${datos.numeroRecibo}`, 10, FACTURA_HEIGHT - 10, { align: "center" });

  // Guardar
  await previewAndSavePDF(doc, `Factura_${datos.numeroFactura}.pdf`);
  
  return doc;
}

/** Factura de entrega (parte de la venta): se puede imprimir cuando la venta tiene fecha de entrega */
export async function generarFacturaEntrega(datos: {
  numeroFactura: string;
  fecha: string;
  cliente: { nombre: string; apellido: string; cedula: string; ruc?: string; direccion?: string };
  venta: { numeroVenta: string; fraccion?: string; manzana?: string; lote?: string };
  total: number;
  formaPago?: string;
}) {
  const total = datos.total || 0;
  return generarFacturaCobro({
    numeroFactura: datos.numeroFactura,
    numeroRecibo: `ENT-${datos.venta.numeroVenta}`,
    fecha: datos.fecha,
    cliente: datos.cliente,
    venta: datos.venta,
    items: [{ concepto: "Entrega de terreno", cantidad: 1, precioUnitario: total, subtotal: total }],
    subtotal: total,
    iva: 0,
    interes: 0,
    descuento: 0,
    total,
    formaPago: datos.formaPago,
  });
}

// Función para convertir números a palabras en español
function numeroALetras(numero: number): string {
  if (numero === 0) return 'cero';
  if (numero < 0) return 'menos ' + numeroALetras(-numero);

  const unidades = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];
  const decenas = ['', '', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
  const especiales = ['diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve'];
  const centenas = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

  let resultado = '';
  
  // Miles de millones
  const milesMillones = Math.floor(numero / 1000000000);
  if (milesMillones > 0) {
    resultado += convertirGrupo(milesMillones) + ' mil ';
    numero = numero % 1000000000;
  }

  // Millones
  const millones = Math.floor(numero / 1000000);
  if (millones > 0) {
    resultado += convertirGrupo(millones);
    if (millones === 1) {
      resultado += ' millón ';
    } else {
      resultado += ' millones ';
    }
    numero = numero % 1000000;
  }

  // Miles
  const miles = Math.floor(numero / 1000);
  if (miles > 0) {
    if (miles === 1) {
      resultado += 'mil ';
    } else {
      resultado += convertirGrupo(miles) + ' mil ';
    }
    numero = numero % 1000;
  }

  // Cientos, decenas y unidades
  if (numero > 0) {
    resultado += convertirGrupo(numero);
  }

  return resultado.trim();
}

/** Ítem de factura preimpresa (misma forma que generarFacturaPreimpresa). */
export type ItemFacturaPreimpresa = {
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  exentas?: number;
  iva5?: number;
  iva10?: number;
  baseGravada5?: number;
  baseGravada10?: number;
};

export function itemColumnasPreimpresa(item: ItemFacturaPreimpresa) {
  const cantidad = item.cantidad || 1;
  const precioUnitario = item.precioUnitario || 0;
  const iva5 = item.iva5 || 0;
  const iva10 = item.iva10 || 0;
  const exentas = item.exentas !== undefined ? item.exentas : precioUnitario * 0.7;
  // "Gravada X%" es el 30% de la cuota CON el IVA incluido (no la base neta sin IVA): al ser
  // IVA = G/21 (5%) o G/11 (10%), despejando G = iva × 21 / iva × 11. Así "Exenta" (70%) +
  // "Gravada" (30%, con su IVA embebido) reconstruyen el 100% de la cuota sin sumar el IVA aparte.
  // El interés moratorio (siempre al 10%, IVA sumado aparte: iva = interés/10) también cuadra con
  // × 11, porque gravada = interés + iva = iva×10 + iva = iva×11.
  const baseGravada5 =
    item.baseGravada5 !== undefined ? item.baseGravada5 : iva5 > 0 ? iva5 * 21 : 0;
  const baseGravada10 =
    item.baseGravada10 !== undefined ? item.baseGravada10 : iva10 > 0 ? iva10 * 11 : 0;
  const importeLinea = precioUnitario * cantidad;
  return { cantidad, precioUnitario, exentas, baseGravada5, baseGravada10, importeLinea };
}

export function totalesItemsPreimpresa(items: ItemFacturaPreimpresa[]) {
  let cantidadTotal = 0;
  let importeTotal = 0;
  let subtotalExentas = 0;
  let subtotal5 = 0;
  let subtotal10 = 0;
  for (const item of items) {
    const c = itemColumnasPreimpresa(item);
    cantidadTotal += c.cantidad;
    importeTotal += c.importeLinea;
    subtotalExentas += c.exentas;
    subtotal5 += c.baseGravada5;
    subtotal10 += c.baseGravada10;
  }
  return { cantidadTotal, importeTotal, subtotalExentas, subtotal5, subtotal10 };
}

/** Canvas del personalizador (FacturaTab), en px. Fuente única en facturaLayoutConstants. */
const LAYOUT_CANVAS_W = FACTURA_CANVAS_W;
const LAYOUT_CANVAS_H = FACTURA_CANVAS_H;

function normalizarRespuestaConfig(resp: unknown): Record<string, unknown> {
  if (resp && typeof resp === "object") {
    const r = resp as Record<string, unknown>;
    if (r.data && typeof r.data === "object") return r.data as Record<string, unknown>;
    return r;
  }
  return {};
}

async function obtenerSeparacionDuplicadoMm(): Promise<number> {
  try {
    const raw = await apiService.getConfiguracionSistema();
    const cfg = normalizarRespuestaConfig(raw);
    const cm = Number(cfg.factura_separacion_duplicado_cm);
    if (Number.isFinite(cm) && cm > 0 && cm <= 20) {
      return Math.round(cm * 10);
    }
    if (Number.isFinite(cm) && cm === 0) {
      return 0;
    }
  } catch (e) {
    logger.warn("No se pudo leer factura_separacion_duplicado_cm", { error: String(e) });
  }
  return 0;
}

async function obtenerDimensionesFacturaMm(): Promise<{
  anchoMm: number;
  copiaAltoMm: number;
  gapMm: number;
}> {
  try {
    const raw = await apiService.getConfiguracionSistema();
    const cfg = normalizarRespuestaConfig(raw);
    const anchoCm = Number(cfg.factura_ancho_cm);
    const altoCm = Number(cfg.factura_alto_cm);
    const anchoMm = Number.isFinite(anchoCm) ? facturaAnchoMmDesdeCm(anchoCm) : FACTURA_ANCHO_MM_DEFAULT;
    const copiaAltoMm = Number.isFinite(altoCm) ? facturaAltoCopiaMmDesdeCm(altoCm) : FACTURA_ALTO_COPIA_MM_DEFAULT;
    const gapMm = await obtenerSeparacionDuplicadoMm();
    return { anchoMm, copiaAltoMm, gapMm };
  } catch (e) {
    logger.warn("No se pudo leer dimensiones de factura", { error: String(e) });
    return {
      anchoMm: FACTURA_ANCHO_MM_DEFAULT,
      copiaAltoMm: FACTURA_ALTO_COPIA_MM_DEFAULT,
      gapMm: 0,
    };
  }
}

/** Opciones para cómo mostrar el documento del cliente en PDF. */
export type TextoDocumentoClienteOpciones = {
  /** En preimpreso las leyendas RUC/CI ya están en el papel; por defecto sólo el número. */
  conEtiquetas?: boolean;
};

/**
 * Valor del documento tributario del cliente para factura: preferencia RUC sobre C.I.
 * En preimpreso se omite el texto "R.U.C.:" / "C.I.:" (el talón ya lo trae); en factura PDF generada opcionalmente `conEtiquetas: true`.
 */
export function textoDocumentoClienteFactura(
  cliente: {
    cedula?: string;
    ruc?: string;
    ci?: string;
  },
  options?: TextoDocumentoClienteOpciones,
): string {
  const ci = String(cliente?.cedula ?? cliente?.ci ?? "").trim();
  const ruc = String(cliente?.ruc ?? "").trim();
  const conEt = options?.conEtiquetas === true;
  if (ruc) return conEt ? `R.U.C.: ${ruc}` : ruc;
  if (ci) return conEt ? `C.I.: ${ci}` : ci;
  return "";
}

async function obtenerLayoutFactura(): Promise<BloqueLayoutFactura[]> {
  try {
    const raw = await apiService.getConfiguracionSistema();
    const cfg = normalizarRespuestaConfig(raw);
    const layout = cfg.layout_factura;
    if (!Array.isArray(layout) || layout.length === 0) return [];
    const parsed = layout.filter((b): b is BloqueLayoutFactura => {
      if (!b || typeof b !== "object") return false;
      const o = b as Record<string, unknown>;
      return typeof o.id === "string" && typeof o.x === "number" && typeof o.y === "number";
    }) as BloqueLayoutFactura[];
    return layoutSinMarcaCondicionLegacy(parsed).map((b) => normalizarBloqueFactura(b));
  } catch (e) {
    logger.warn("No se pudo cargar layout_factura", { error: String(e) });
    return [];
  }
}

function buildLayoutFieldValuesPreimpresa(datos: {
  numeroFactura: string;
  fechaEmision: string;
  cliente: {
    nombre: string;
    apellido?: string;
    razonSocial?: string;
    cedula?: string;
    ruc?: string;
    direccion?: string;
    telefono?: string;
  };
  items: ItemFacturaPreimpresa[];
  subtotal: number;
  iva5: number;
  iva10: number;
  totalIva: number;
  total: number;
  formaPago?: string;
}): Record<string, string> {
  const nombreCompleto =
    datos.cliente.razonSocial ||
    `${datos.cliente.nombre || ""} ${datos.cliente.apellido || ""}`.trim();
  const concepto = datos.items.map((i) => i.descripcion).filter(Boolean).join("; ");
  const t = totalesItemsPreimpresa(datos.items);
  const totalLetras = `${numeroALetras(Math.floor(datos.total))} guaraníes`;

  const formaPagoNormalizada = (datos.formaPago || "").trim().toLowerCase();
  const esContado = formaPagoNormalizada === "contado";
  return {
    razon_social: EMPRESA.nombre,
    ruc: EMPRESA.ruc,
    direccion: [EMPRESA.direccion, EMPRESA.ciudad].filter(Boolean).join(" — "),
    timbrado: `${EMPRESA.timbrado} Vig. ${EMPRESA.fechaInicioVigencia} - ${EMPRESA.fechaFinVigencia}`,
    fecha: format(parseLocalDate(datos.fechaEmision) || new Date(datos.fechaEmision), "dd/MM/yyyy"),
    numero: datos.numeroFactura,
    cliente: nombreCompleto,
    cliente_direccion: (datos.cliente.direccion || "").trim(),
    cliente_documento: textoDocumentoClienteFactura(datos.cliente),
    cliente_telefono: (datos.cliente.telefono || "").trim(),
    marca_contado: esContado ? "X" : "",
    marca_credito: esContado ? "" : "X",
    cantidad: String(t.cantidadTotal || 0),
    concepto,
    importe: formatCurrency(t.importeTotal),
    exenta: formatCurrency(t.subtotalExentas),
    gravada_5: formatCurrency(t.subtotal5),
    gravada_10: formatCurrency(t.subtotal10),
    subtotal_exenta: formatCurrency(t.subtotalExentas),
    subtotal_gravada_5: formatCurrency(t.subtotal5),
    subtotal_gravada_10: formatCurrency(t.subtotal10),
    total_letras: totalLetras,
    total: formatCurrency(datos.total),
    monto: formatCurrency(datos.subtotal),
    iva_5: formatCurrency(datos.iva5),
    iva_10: formatCurrency(datos.iva10),
    total_iva: formatCurrency(datos.totalIva),
  };
}

/** Dibuja bloques del personalizador; devuelve el borde inferior más bajo (mm). */
function dibujarBloquesLayoutPreimpresa(
  doc: jsPDF,
  layout: BloqueLayoutFactura[],
  valores: Record<string, string>,
  pageW: number,
  pageH: number,
  offsetY: number = 0
): number {
  let maxBottom = 0;
  for (const b of layout) {
    const x = (b.x / LAYOUT_CANVAS_W) * pageW;
    const y = (b.y / LAYOUT_CANVAS_H) * pageH + offsetY;
    const w = (b.width / LAYOUT_CANVAS_W) * pageW;
    const h = (b.height / LAYOUT_CANVAS_H) * pageH;
    maxBottom = Math.max(maxBottom, y + h);
    if (!bloqueImprimeEnPdf(b)) continue;
    const raw = (valores[b.id] ?? "").trim();
    const text =
      raw ||
      (b.id === "detalle" ? (valores.concepto ?? "").trim() : "");
    if (!text) continue;
    const fontPt = Math.max(6, Math.min(24, Math.round((b.fontSize || 9) * 0.62)));
    doc.setFont("helvetica", b.fontWeight === "bold" ? "bold" : "normal");
    doc.setFontSize(fontPt);
    doc.setTextColor(COLORS.text);
    const innerW = Math.max(4, w - 2);
    const lines = doc.splitTextToSize(text, innerW);
    const lineHeightMm = (fontPt * 1.2 * 25.4) / 72;
    let yy = y + lineHeightMm * 0.85;
    for (const line of lines) {
      if (yy > y + h - 0.5) break;
      doc.text(line, x + 1, yy);
      yy += lineHeightMm;
    }
  }
  return maxBottom;
}

function convertirGrupo(numero: number): string {
  if (numero === 0) return '';
  
  const unidades = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];
  const decenas = ['', '', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
  const especiales = ['diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve'];
  const centenas = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

  if (numero < 10) {
    return unidades[numero];
  }
  
  if (numero < 20) {
    return especiales[numero - 10];
  }
  
  if (numero < 100) {
    const decena = Math.floor(numero / 10);
    const unidad = numero % 10;
    if (unidad === 0) {
      return decenas[decena];
    }
    if (decena === 2 && unidad > 0) {
      return 'veinti' + unidades[unidad];
    }
    return decenas[decena] + ' y ' + unidades[unidad];
  }
  
  if (numero < 1000) {
    const centena = Math.floor(numero / 100);
    const resto = numero % 100;
    if (centena === 1 && resto === 0) return 'cien';
    const parteCentena = centenas[centena];
    const parteResto = resto > 0 ? ' ' + convertirGrupo(resto) : '';
    return parteCentena + parteResto;
  }
  
  return '';
}

// Generar factura preimpresa (formato personalizado: 15cm alto x 21cm largo)
export async function generarFacturaPreimpresa(datos: {
  numeroFactura: string;
  fechaEmision: string;
  cliente: {
    nombre: string;
    apellido?: string;
    razonSocial?: string;
    cedula?: string;
    ruc?: string;
    direccion?: string;
    telefono?: string;
  };
  items: Array<{
    descripcion: string;
    cantidad: number;
    precioUnitario: number;
    exentas?: number;
    iva5?: number;
    iva10?: number;
    baseGravada5?: number;
    baseGravada10?: number;
  }>;
  subtotal: number;
  iva5: number;
  iva10: number;
  totalIva: number;
  total: number;
  formaPago?: string;
}) {
  const { anchoMm, copiaAltoMm, gapMm } = await obtenerDimensionesFacturaMm();
  const PAGE_WIDTH = anchoMm;
  const FACTURA_SECTION_HEIGHT = facturaCopiaAltoMm(copiaAltoMm);
  const PAGE_HEIGHT = facturaHojaAltoMm(copiaAltoMm, gapMm);
  const segundaCopiaOffset = FACTURA_SECTION_HEIGHT + normalizarFacturaGapMm(gapMm);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [PAGE_WIDTH, PAGE_HEIGHT],
  });
  
  // Verificar dimensiones del documento
  logger.debug('Factura creada con dimensiones', {
    width: doc.internal.pageSize.getWidth(),
    height: doc.internal.pageSize.getHeight(),
    expectedWidth: PAGE_WIDTH,
    expectedHeight: PAGE_HEIGHT
  });

  const layoutFactura = await obtenerLayoutFactura();
  const usarLayoutPersonal = layoutFactura.length > 0;
  if (usarLayoutPersonal) {
    const valoresLayout = buildLayoutFieldValuesPreimpresa(datos);
    dibujarBloquesLayoutPreimpresa(
      doc,
      layoutFactura,
      valoresLayout,
      PAGE_WIDTH,
      FACTURA_SECTION_HEIGHT,
      0
    );
    dibujarBloquesLayoutPreimpresa(
      doc,
      layoutFactura,
      valoresLayout,
      PAGE_WIDTH,
      FACTURA_SECTION_HEIGHT,
      segundaCopiaOffset,
    );
    await previewAndSavePDF(doc, `Factura_${datos.numeroFactura}.pdf`);
    return doc;
  }

  // Sin layout guardado: solo entonces se usa la plantilla fija (tabla de ítems, subtotales, IVA, total en letras).
  // Posiciones exactas según especificaciones (en mm)
  // Datos del cliente
  const fechaY = 42; // 4.2cm desde arriba
  const fechaX = 42; // 4.2cm desde izquierda
  
  const nombreY = 48; // 4.8cm desde arriba
  const nombreX = 48; // 4.8cm desde izquierda
  
  const direccionY = 53; // 5.3cm desde arriba
  const direccionX = 32; // 3.2cm desde izquierda
  
  // Campos desde la derecha (convertir a desde izquierda)
  // PAGE_WIDTH es el ancho (21cm = 210mm)
  // Contado X: 4cm desde derecha = 21cm - 4cm = 17cm = 170mm
  const contadoX = PAGE_WIDTH - 40; // 170mm
  const creditoX = PAGE_WIDTH - 28; // 182mm
  // RUC y Tel: 5.2cm desde derecha = 21cm - 5.2cm = 15.8cm = 158mm
  // Pero según las especificaciones, RUC y Tel están en la misma posición vertical que dirección
  const rucX = PAGE_WIDTH - 52; // 158mm
  const telX = PAGE_WIDTH - 52; // 158mm (misma posición que RUC, pero en línea diferente)
  
  const tablaInicioY = 66;
  
  // Columnas de la tabla (desde izquierda)
  const colCantX = 20; // 2cm desde izquierda
  const colCantWidth = 10; // 1cm ancho máximo
  
  const colDescX = 30; // 3cm desde izquierda
  const colDescWidth = 100; // 10cm ancho máximo
  
  // Columna "Precio" (precio unitario/línea) removida: no se imprime en la factura.
  const colExentaX = 142; // 14.2cm desde izquierda
  const colExentaWidth = 19; // 1.9cm ancho máximo
  
  const col5X = 160; // 16cm desde izquierda
  const col5Width = 19; // 1.9cm ancho máximo
  
  const col10X = 175; // 17.5cm desde izquierda
  const col10Width = 25; // 2.5cm ancho máximo
  
  // Totales
  const subtotalY = 109; // 10.9cm desde arriba
  
  const totalNumX = 175; // 17.5cm desde izquierda
  const totalNumWidth = 25; // 2.5cm ancho máximo
  const totalNumY = 120; // 12cm desde arriba
  
  const totalLetraX = 58; // 5.8cm desde izquierda
  const totalLetraWidth = 160; // 16cm ancho máximo
  const totalLetraY = 118; // 11.8cm desde arriba
  
  // Liquidación del IVA (desde abajo: 2cm)
  // PAGE_HEIGHT es el alto (15cm = 150mm)
  const liquidacionY = FACTURA_SECTION_HEIGHT - 20;
  const liquidacion5X = 55; // 5.5cm desde izquierda
  const liquidacion5Width = 30; // 3cm ancho máximo
  const liquidacion10X = 95; // 9.5cm desde izquierda
  const liquidacion10Width = 38; // 3.8cm ancho máximo
  const liquidacionTotalX = 116; // 11.6cm desde izquierda
  const liquidacionTotalWidth = 55; // 5.5cm ancho máximo

  const dibujarFacturaEnOffset = (offsetY: number) => {
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.text);

    doc.text(format(parseLocalDate(datos.fechaEmision) || new Date(datos.fechaEmision), "dd/MM/yyyy"), fechaX, fechaY + offsetY);

    const nombreCompleto = datos.cliente.razonSocial ||
      `${datos.cliente.nombre || ''} ${datos.cliente.apellido || ''}`.trim();
    doc.text(nombreCompleto, nombreX, nombreY + offsetY);
    doc.text(datos.cliente.direccion || '', direccionX, direccionY + offsetY);

    const formaPagoNormalizada = (datos.formaPago || "").trim().toLowerCase();
    if (formaPagoNormalizada === "contado") {
      doc.text("X", contadoX, direccionY + offsetY);
    } else {
      doc.text("X", creditoX, direccionY + offsetY);
    }

    const docCliente = textoDocumentoClienteFactura(datos.cliente);
    const docLines = doc.splitTextToSize(docCliente, Math.max(36, PAGE_WIDTH - rucX - 10));
    let lineYDoc = direccionY + offsetY;
    docLines.forEach((ln) => {
      doc.text(ln, rucX, lineYDoc);
      lineYDoc += 4;
    });
    doc.text(datos.cliente.telefono || "", telX, direccionY + offsetY);

    let yPos = tablaInicioY + offsetY;
    doc.setFontSize(7);
    datos.items.forEach((item) => {
      const c = itemColumnasPreimpresa(item);
      doc.text(String(c.cantidad), colCantX, yPos);
      const descripcion = item.descripcion || "";
      const descripcionLines = doc.splitTextToSize(descripcion, colDescWidth);
      doc.text(descripcionLines[0], colDescX, yPos);
      doc.text(formatCurrency(c.exentas), colExentaX, yPos);
      doc.text(formatCurrency(c.baseGravada5), col5X, yPos);
      doc.text(formatCurrency(c.baseGravada10), col10X, yPos);
      yPos += 4;
      for (let i = 1; i < descripcionLines.length; i++) {
        doc.text(descripcionLines[i], colDescX, yPos);
        yPos += 4;
      }
    });

    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    const { subtotalExentas, subtotal5, subtotal10 } = totalesItemsPreimpresa(datos.items);
    doc.text(formatCurrency(subtotalExentas), colExentaX, subtotalY + offsetY);
    doc.text(formatCurrency(subtotal5), col5X, subtotalY + offsetY);
    doc.text(formatCurrency(subtotal10), col10X, subtotalY + offsetY);
    doc.text(formatCurrency(datos.total), totalNumX, totalNumY + offsetY);

    const totalEnLetras = numeroALetras(Math.floor(datos.total));
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    const textoLetras = `${totalEnLetras} guaraníes`;
    const lines = doc.splitTextToSize(textoLetras, totalLetraWidth);
    doc.text(lines, totalLetraX, totalLetraY + offsetY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(formatCurrency(datos.iva5), liquidacion5X, liquidacionY + offsetY);
    doc.text(formatCurrency(datos.iva10), liquidacion10X, liquidacionY + offsetY);
    doc.text(formatCurrency(datos.totalIva), liquidacionTotalX, liquidacionY + offsetY);
  };

  dibujarFacturaEnOffset(0);
  dibujarFacturaEnOffset(segundaCopiaOffset);

  // Previsualizar
  await previewAndSavePDF(doc, `Factura_${datos.numeroFactura}.pdf`);
  
  return doc;
}

