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
  nombre: "SERIMSA Inmobiliaria",
  direccion: "Alberdi 678 c/ Haedo",
  telefono: "Tel: 490-393",
  fax: "Fax: 496-330",
  ciudad: "Asunción - Paraguay",
  ruc: "80012345-1" // RUC de la empresa
};

// Colores corporativos
const COLORS = {
  primary: "#0891b2",
  secondary: "#06b6d4",
  text: "#1f2937",
  lightGray: "#f3f4f6",
};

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
    theme: "striped",
    headStyles: { fillColor: COLORS.primary, fontSize: 7 },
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
  doc.save(`Factura_${datos.numeroFactura}.pdf`);
  
  return doc;
}

