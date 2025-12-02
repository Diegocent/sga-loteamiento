// Generador de contratos personalizados
import jsPDF from "jspdf";
import { formatCurrency } from "./utils";
import { format } from "date-fns";
import { apiService } from "@/services/api";
import logoImage from "@/assets/logo.png";

// Datos de la empresa
const EMPRESA = {
  nombre: "SERIMSA Inmobiliaria",
  direccion: "Alberdi 678 c/ Haedo",
  telefono: "Tel: 490-393",
  fax: "Fax: 496-330",
  ciudad: "Asunción - Paraguay",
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
    img.onerror = () => resolve(""); // Si falla, retornar string vacío
    try {
      img.src = logoImage;
    } catch {
      resolve("");
    }
  });
}

// Función para convertir HTML a texto plano (básico)
function htmlToText(html: string): string {
  const div = document.createElement("div");
  div.innerHTML = html;
  return div.textContent || div.innerText || "";
}

// Función para reemplazar variables en el texto
function reemplazarVariables(texto: string, datosVenta: any): string {
  const cliente = datosVenta.cliente || {};
  const lote = datosVenta.lote || {};
  const manzana = datosVenta.manzana || {};
  const fraccion = datosVenta.fraccion || {};
  
  // Determinar El/La según sexo
  const articulo = cliente.sexo === "F" ? "La" : "El";
  const articuloMin = cliente.sexo === "F" ? "la" : "el";
  
  return texto
    .replace(/\{cliente_nombre\}/g, cliente.nombre || "")
    .replace(/\{cliente_apellido\}/g, cliente.apellido || "")
    .replace(/\{cliente_ci\}/g, cliente.ci || "")
    .replace(/\{cliente_sexo\}/g, cliente.sexo || "")
    .replace(/\{El\/La\}/g, articulo)
    .replace(/\{el\/la\}/g, articuloMin)
    .replace(/\{lote_numero\}/g, String(lote.numero || ""))
    .replace(/\{manzana_numero\}/g, String(manzana.numero || ""))
    .replace(/\{fraccion_nombre\}/g, fraccion.nombre || String(fraccion.numero || ""))
    .replace(/\{precio\}/g, formatCurrency(datosVenta.precio || 0))
    .replace(/\{fecha_venta\}/g, datosVenta.fecha ? format(new Date(datosVenta.fecha), "dd/MM/yyyy") : format(new Date(), "dd/MM/yyyy"));
}

// Función para agregar header con logo
async function addHeader(doc: jsPDF, titulo: string) {
  let yPos = 10;
  
  // Intentar agregar logo
  try {
    const logoBase64 = await getLogoBase64();
    if (logoBase64) {
      doc.addImage(logoBase64, 'PNG', 20, yPos, 30, 30);
      yPos = 45;
    } else {
      throw new Error("No logo available");
    }
  } catch (error) {
    // Fallback: usar placeholder
    doc.setFillColor(COLORS.primary);
    doc.rect(20, yPos, 30, 30, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text("S", 28, yPos + 20);
    yPos = 45;
  }

  // Información de la empresa
  doc.setTextColor(COLORS.text);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(EMPRESA.nombre, 55, yPos);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(EMPRESA.direccion, 55, yPos + 7);
  doc.text(`${EMPRESA.telefono}     ${EMPRESA.fax}`, 55, yPos + 12);
  doc.text(EMPRESA.ciudad, 55, yPos + 17);

  // Título del documento
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(titulo, doc.internal.pageSize.getWidth() / 2, yPos + 25, {
    align: "center",
  });

  return yPos + 35;
}

// Función para agregar footer
function addFooter(doc: jsPDF) {
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  
  doc.setDrawColor(COLORS.primary);
  doc.setLineWidth(0.5);
  for (let i = 0; i < pageWidth; i += 40) {
    doc.line(i, pageHeight - 10, i + 20, pageHeight - 10);
  }
}

// Generar contrato personalizado
export async function generarContratoPersonalizado(
  datosVenta: any,
  tipoContrato: "contado" | "credito" = "credito"
) {
  const doc = new jsPDF();

  // Obtener configuración de contratos
  let contratoConfig: any = null;
  try {
    const config = await apiService.getConfiguracionSistema();
    const configData = (config as any)?.data || config || {};
    const contratos = configData.contratos || {};
    contratoConfig = contratos[tipoContrato];
  } catch (error) {
    // Si no hay configuración, usar contrato por defecto
  }

  // Si no hay contrato personalizado, usar el generador antiguo
  if (!contratoConfig || !contratoConfig.parteGeneral) {
    // Llamar al generador antiguo
    const { generarContratoVenta } = await import("./pdfGenerator");
    return generarContratoVenta(datosVenta);
  }

  let yPos = await addHeader(
    doc,
    `CONTRATO DE COMPRAVENTA Nº ${datosVenta.numeroVenta || "N/A"}`
  );

  // Parte General
  if (contratoConfig.parteGeneral) {
    const parteGeneralTexto = htmlToText(contratoConfig.parteGeneral);
    const parteGeneralProcesada = reemplazarVariables(parteGeneralTexto, datosVenta);
    
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const linesGeneral = doc.splitTextToSize(parteGeneralProcesada, 170);
    doc.text(linesGeneral, 20, yPos);
    yPos += linesGeneral.length * 5 + 10;
  }

  // Cláusulas
  if (contratoConfig.clausulas && contratoConfig.clausulas.length > 0) {
    for (const clausula of contratoConfig.clausulas) {
      if (yPos > 250) {
        doc.addPage();
        yPos = 20;
      }

      // Título de la cláusula
      const tituloProcesado = reemplazarVariables(clausula.titulo || "", datosVenta);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(tituloProcesado, 20, yPos);
      yPos += 6;

      // Contenido de la cláusula
      const contenidoTexto = htmlToText(clausula.contenido || "");
      const contenidoProcesado = reemplazarVariables(contenidoTexto, datosVenta);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      const lines = doc.splitTextToSize(contenidoProcesado, 170);
      doc.text(lines, 20, yPos);
      yPos += lines.length * 5 + 5;
    }
  }

  // Parte Final
  if (contratoConfig.parteFinal) {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }

    const parteFinalTexto = htmlToText(contratoConfig.parteFinal);
    const parteFinalProcesada = reemplazarVariables(parteFinalTexto, datosVenta);
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const linesFinal = doc.splitTextToSize(parteFinalProcesada, 170);
    doc.text(linesFinal, 20, yPos);
    yPos += linesFinal.length * 5 + 10;
  }

  // Espacio para Firmas (no editable)
  if (yPos > 220) {
    doc.addPage();
    yPos = 20;
  }

  yPos += 20;
  doc.setDrawColor(COLORS.text);
  doc.setLineWidth(0.5);
  doc.line(30, yPos, 90, yPos);
  doc.line(120, yPos, 180, yPos);
  yPos += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("EL VENDEDOR", 45, yPos);
  doc.text("LA COMPRADORA", 130, yPos);

  addFooter(doc);

  doc.save(`Contrato_${datosVenta.numeroVenta || "N/A"}.pdf`);
}

