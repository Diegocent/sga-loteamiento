// Generador de facturas con medidas estándar
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency } from "./utils";
import { format } from "date-fns";
import logoImage from "@/assets/logo.png";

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

// Función helper para previsualizar el PDF (sin descarga automática)
function previewAndSavePDF(doc: jsPDF, filename: string) {
  // Solo abrir en nueva ventana para previsualizar
  const pdfBlob = doc.output('blob');
  const pdfUrl = URL.createObjectURL(pdfBlob);
  window.open(pdfUrl, '_blank');
  
  // NO descargar automáticamente - el usuario puede descargar desde la previsualización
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
  doc.text(`C.I.: ${datos.cliente.cedula}`, 10, yPos);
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
  doc.text(`Fecha: ${format(new Date(datos.fecha), "dd/MM/yyyy")}`, 10, yPos);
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
  previewAndSavePDF(doc, `Factura_${datos.numeroFactura}.pdf`);
  
  return doc;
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

// Generar factura preimpresa (formato A4)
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
  }>;
  subtotal: number;
  iva5: number;
  iva10: number;
  totalIva: number;
  total: number;
}) {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4", // 297mm x 210mm (horizontal)
  });

  // Configuración de márgenes y posiciones (A4 horizontal: 297mm x 210mm)
  const marginLeft = 10;
  const marginTop = 10;
  let yPos = marginTop;

  // Encabezado - Información del timbrado (parte superior derecha)
  // Posiciones ajustadas según la factura preimpresa
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("FACTURA", 220, yPos); // Posición derecha
  yPos += 5;
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(`N°: ${datos.numeroFactura}`, 220, yPos);
  yPos += 5;
  doc.text(`Timbrado N°: ${EMPRESA.timbrado}`, 220, yPos);
  yPos += 5;
  doc.text(`Fecha Inicio de Vigencia: ${EMPRESA.fechaInicioVigencia}`, 220, yPos);
  yPos += 5;
  doc.text(`Fecha Fin de Vigencia: ${EMPRESA.fechaFinVigencia}`, 220, yPos);
  yPos += 5;
  doc.text(`Fecha de Emisión: ${format(new Date(datos.fechaEmision), "dd/MM/yyyy")}`, 220, yPos);
  yPos += 5;
  doc.text("Condición de Venta: CONTADO", 220, yPos);
  
  yPos = marginTop + 35; // Posición para datos del cliente (izquierda)

  // Datos del cliente (izquierda) - posiciones según factura preimpresa
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  const nombreCompleto = datos.cliente.razonSocial || 
    `${datos.cliente.nombre || ''} ${datos.cliente.apellido || ''}`.trim();
  doc.text(nombreCompleto, marginLeft, yPos);
  yPos += 6;

  doc.text(datos.cliente.direccion || '', marginLeft, yPos);
  yPos += 6;

  doc.text(datos.cliente.ruc || datos.cliente.cedula || '', marginLeft, yPos);
  yPos += 8; // Espacio antes de los items

  // Items sin tabla - solo texto posicionado según factura preimpresa
  // Las posiciones exactas se ajustan según los espacios en blanco de la factura preimpresa
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  
  datos.items.forEach((item, index) => {
    const cantidad = item.cantidad || 1;
    const precioUnitario = item.precioUnitario || 0;
    const exentas = item.exentas || 0;
    const iva5 = item.iva5 || 0;
    const iva10 = item.iva10 || 0;
    const valorVenta5 = iva5 > 0 ? (iva5 / 0.05) : 0; // Base para IVA 5%
    const valorVenta10 = iva10 > 0 ? (iva10 / 0.10) : 0; // Base para IVA 10%

    // Posiciones ajustadas según la factura preimpresa
    // CANT. (columna 1)
    doc.text(cantidad.toString(), marginLeft + 5, yPos);
    
    // DESCRIPCIÓN (columna 2) - ajustar según el espacio disponible
    const descripcion = item.descripcion || '';
    const descripcionLines = doc.splitTextToSize(descripcion, 60); // Ancho máximo para descripción
    doc.text(descripcionLines[0], marginLeft + 25, yPos);
    
    // PRECIO UNITARIO (columna 3)
    doc.text(formatCurrency(precioUnitario), marginLeft + 90, yPos);
    
    // EXENTAS (columna 4)
    doc.text(formatCurrency(exentas), marginLeft + 130, yPos);
    
    // VALOR DE VENTA (5%) (columna 5)
    doc.text(formatCurrency(valorVenta5), marginLeft + 165, yPos);
    
    // VALOR DE VENTA (10%) (columna 6)
    doc.text(formatCurrency(valorVenta10), marginLeft + 210, yPos);
    
    yPos += 5; // Espacio entre items

    // Si la descripción tiene más líneas, continuarlas (solo en la columna de descripción)
    for (let i = 1; i < descripcionLines.length; i++) {
      doc.text(descripcionLines[i], marginLeft + 25, yPos);
      yPos += 5;
    }
  });

  const finalY = yPos;

  // Totales (parte inferior izquierda) - posiciones según factura preimpresa
  yPos = finalY + 8;
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  
  doc.text("SUB TOTAL:", marginLeft, yPos);
  doc.text(formatCurrency(datos.subtotal), marginLeft + 140, yPos);
  yPos += 6;

  // Total a pagar en letras
  const totalEnLetras = numeroALetras(Math.floor(datos.total));
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("TOTAL A PAGAR (en letras) Gs.:", marginLeft, yPos);
  yPos += 5;
  // Dividir el texto en líneas si es muy largo
  const textoLetras = `${totalEnLetras} guaraníes`;
  const maxWidth = 180;
  const lines = doc.splitTextToSize(textoLetras, maxWidth);
  doc.text(lines, marginLeft, yPos);
  yPos += lines.length * 4;
  yPos += 6;

  // Liquidación del IVA
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("LIQUIDACIÓN DEL I.V.A. (5%):", marginLeft, yPos);
  doc.text(formatCurrency(datos.iva5), marginLeft + 140, yPos);
  yPos += 6;

  doc.text("(10%):", marginLeft, yPos);
  doc.text(formatCurrency(datos.iva10), marginLeft + 140, yPos);
  yPos += 6;

  doc.text("TOTAL I.V.A.:", marginLeft, yPos);
  doc.text(formatCurrency(datos.totalIva), marginLeft + 140, yPos);

  // Previsualizar
  previewAndSavePDF(doc, `Factura_${datos.numeroFactura}.pdf`);
  
  return doc;
}

