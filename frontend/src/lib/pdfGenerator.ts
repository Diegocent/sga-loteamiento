import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency } from "./utils";
import type { CierreCaja, Pago } from "@/types";
import { format } from "date-fns";
import { logger } from "./logger";

// Datos de la empresa
const EMPRESA = {
  nombre: "SERINMSA Inmobiliaria",
  direccion: "Alberdi 678 c/ Haedo",
  telefono: "Tel: 490-393",
  fax: "Fax: 496-330",
  ciudad: "Asunción - Paraguay",
  email: "tonymen17@gmail.com",
};

// Colores corporativos
const COLORS = {
  primary: "#0891b2", // cyan-600
  secondary: "#06b6d4", // cyan-500
  text: "#1f2937", // gray-800
  lightGray: "#f3f4f6", // gray-100
};

// Importar logo
import logoImage from "@/assets/logo.png";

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

// Función para agregar header (sin logo para ahorrar tinta en reportes)
async function addHeader(doc: jsPDF, titulo: string) {
  let yPos = 20;

  // Información de la empresa (sin logo para ahorrar tinta)
  doc.setTextColor(0, 0, 0); // Negro para ahorrar tinta
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(EMPRESA.nombre, 20, yPos);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(EMPRESA.direccion, 20, yPos + 7);
  doc.text(`${EMPRESA.telefono}     ${EMPRESA.fax}`, 20, yPos + 12);
  doc.text(EMPRESA.ciudad, 20, yPos + 17);

  // Título del documento
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(titulo, doc.internal.pageSize.getWidth() / 2, yPos + 25, {
    align: "center",
  });

  return yPos + 35; // Retorna la posición Y donde continuar
}

// Función para agregar el footer con información de generación
function addFooter(doc: jsPDF, usuario?: string | null) {
  const pageCount = doc.getNumberOfPages();
  
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    
    // Información de generación en la parte inferior
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100); // Gris
    
    const fechaGeneracion = new Date().toLocaleString('es-PY', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    
    let footerText = `Generado el: ${fechaGeneracion}`;
    if (usuario) {
      footerText += ` | Usuario: ${usuario}`;
    }
    
    // Alinear a la izquierda en la parte inferior
    doc.text(footerText, 20, pageHeight - 10);
    
    // Número de página
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - 20, pageHeight - 10, {
      align: "right"
    });
  }
}

// Función helper para detectar si estamos en Tauri
async function detectTauri(): Promise<boolean> {
  try {
    if (typeof window === 'undefined') return false;

    // PRIMERO: Verificar hostname y protocolo (más confiable para Tauri 2.0)
    // En Tauri 2.0, el hostname suele ser 'tauri.localhost'
    if (window.location.hostname === 'tauri.localhost' ||
      window.location.protocol === 'tauri:') {
      logger.debug('Tauri detectado mediante hostname/protocolo', {
        hostname: window.location.hostname,
        protocol: window.location.protocol
      });
      return true;
    }

    // SEGUNDO: Verificar __TAURI__ (común en versiones antiguas)
    if ((window as any).__TAURI__) {
      logger.debug('Tauri detectado mediante __TAURI__');
      return true;
    }

    // TERCERO: Verificar __TAURI_METADATA__ (Tauri 2.0+)
    if ((window as any).__TAURI_METADATA__) {
      logger.debug('Tauri detectado mediante __TAURI_METADATA__');
      return true;
    }

    // CUARTO: Verificar user agent
    if (navigator.userAgent.includes('Tauri')) {
      logger.debug('Tauri detectado mediante userAgent');
      return true;
    }

    // Intentar importar una API de Tauri para verificar (más confiable)
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      // Si llegamos aquí, las APIs están disponibles
      logger.debug('Tauri detectado mediante importación exitosa de APIs');
      return true;
    } catch (e) {
      logger.debug('No se pudo importar APIs de Tauri', { error: e });
      return false;
    }
  } catch (error: any) {
    logger.debug('Error al detectar Tauri', { error: error?.message });
    return false;
  }
}

// Función helper para previsualizar el PDF (sin descarga automática)
async function previewAndSavePDF(doc: jsPDF, filename: string) {
  logger.info(`Iniciando generación de PDF: ${filename}`);

  try {
    // Verificar si estamos en Tauri de forma más robusta
    const isTauri = await detectTauri();
    logger.debug(`Entorno detectado: ${isTauri ? 'Tauri' : 'Web'}`, {
      filename,
      hostname: typeof window !== 'undefined' ? window.location.hostname : 'undefined',
      protocol: typeof window !== 'undefined' ? window.location.protocol : 'undefined',
      hasTAURI: !!(typeof window !== 'undefined' && (window as any).__TAURI__),
      hasMETADATA: !!(typeof window !== 'undefined' && (window as any).__TAURI_METADATA__),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.substring(0, 50) : 'undefined'
    });

    // Generar el blob del PDF
    logger.debug('Generando blob del PDF...');
    const pdfBlob = doc.output('blob');
    logger.info(`PDF generado exitosamente, tamaño: ${pdfBlob.size} bytes`, { filename, size: pdfBlob.size });

    // En Tauri, crear una ventana de previsualización con el PDF
    if (isTauri) {
      try {
        logger.debug('Creando ventana de previsualización en Tauri...');

        const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');

        // Convertir blob a base64 usando FileReader (más eficiente y evita stack overflow)
        logger.debug('Convirtiendo blob a base64 usando FileReader...');
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            if (typeof reader.result === 'string') {
              // Remover el prefijo "data:application/pdf;base64,"
              const base64String = reader.result.split(',')[1] || reader.result;
              logger.debug('Blob convertido a base64 exitosamente', { base64Length: base64String.length });
              resolve(base64String);
            } else {
              logger.error('Error: reader.result no es string', { resultType: typeof reader.result });
              reject(new Error('Error al convertir blob a base64'));
            }
          };
          reader.onerror = (error) => {
            logger.error('Error en FileReader', { error });
            reject(error);
          };
          reader.readAsDataURL(pdfBlob);
        });
        
        const pdfDataUrl = `data:application/pdf;base64,${base64}`;
        logger.debug('PDF data URL creado, creando HTML...', {
          base64Length: base64.length
        });

        // Crear HTML simple solo con el PDF, sin toolbar personalizada
        // El visor de PDF nativo ya tiene sus propios controles
        const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Previsualización: ${filename}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
    }
    iframe {
      width: 100%;
      height: 100%;
      border: none;
    }
  </style>
</head>
<body>
  <iframe src="${pdfDataUrl}" width="100%" height="100%"></iframe>
</body>
</html>`;

        // Usar data URL directamente para evitar problemas de permisos con archivos
        // Convertir HTML a data URL
        const htmlDataUrl = 'data:text/html;charset=utf-8,' + encodeURIComponent(htmlContent);

        logger.debug('Creando WebviewWindow con data URL...', {
          htmlDataUrlLength: htmlDataUrl.length
        });

        // Crear ventana desde data URL (no requiere permisos de archivos)
        // Usar un ID único para la ventana
        const windowId = `pdf-preview-${Date.now()}`;

        logger.debug('Creando WebviewWindow...', { windowId, htmlDataUrlLength: htmlDataUrl.length });

        const webview = new WebviewWindow(windowId, {
          url: htmlDataUrl,
          title: `Previsualización: ${filename}`,
          width: 1000,
          height: 800,
          center: true,
          resizable: true,
          minimizable: true,
          maximizable: true,
          closable: true,
          decorations: true,
          transparent: false,
          alwaysOnTop: false,
          visible: true // Asegurar que la ventana sea visible
        });

        logger.debug('WebviewWindow creado, esperando eventos...', { windowId });

        // En Tauri 2.0, WebviewWindow es en sí mismo una ventana, no tiene getWindow()
        // Esperar a que la ventana esté lista y asegurarse de que sea visible
        webview.once('tauri://created', async () => {
          logger.debug('Evento tauri://created recibido, mostrando ventana...', { windowId });
          try {
            // En Tauri 2.0, usar directamente el webview
            await webview.show();
            await webview.setFocus();
            logger.info('✓ Ventana mostrada y enfocada exitosamente', { windowId });
          } catch (e: any) {
            logger.error('Error al mostrar ventana después de created', { windowId, error: e?.message, stack: e?.stack });
          }
        });

        // También escuchar el evento de error
        webview.once('tauri://error', (error) => {
          logger.error('Error al crear ventana', { windowId, error });
        });

        // Limpiar recursos cuando se cierra la ventana
        webview.once('tauri://close-requested', () => {
          logger.debug('Ventana cerrada, limpiando recursos', { windowId });
          // Los recursos se limpiarán automáticamente cuando la ventana se cierre
          // pero podemos forzar la limpieza del blob si es necesario
          try {
            // El blob ya está en el data URL, se limpiará cuando la ventana se cierre
            logger.debug('Recursos de ventana marcados para limpieza', { windowId });
          } catch (cleanupError) {
            logger.warn('Error al limpiar recursos de ventana', { windowId, error: cleanupError });
          }
        });

        // Intentar mostrar inmediatamente (puede que la ventana ya esté lista)
        try {
          // Esperar un poco para que la ventana se cree
          await new Promise(resolve => setTimeout(resolve, 100));
          // En Tauri 2.0, usar directamente el webview
          await webview.show();
          await webview.setFocus();
          logger.debug('Ventana mostrada inmediatamente', { windowId });
        } catch (e: any) {
          logger.debug('No se pudo mostrar ventana inmediatamente, esperando evento created', { windowId, error: e?.message });
        }

        logger.info(`✓ Ventana de previsualización creada para: ${filename}`, { filename });

        return;
      } catch (error: any) {
        logger.error(`Error al crear ventana de previsualización en Tauri: ${error?.message || error}`, {
          filename,
          error: error?.toString(),
          stack: error?.stack
        });
        // No continuar con método web si estamos en Tauri, solo mostrar error
        throw error;
      }
    }

    // Método para Web: crear URL del blob y abrir/descargar
    logger.debug('Usando método web para abrir PDF...');
    const pdfUrl = URL.createObjectURL(pdfBlob);
    logger.debug(`URL del blob creada: ${pdfUrl.substring(0, 50)}...`);

    // Si detectamos que estamos en Tauri pero el método anterior falló, 
    // intentar crear ventana de Tauri directamente como último recurso
    if (window.location.hostname === 'tauri.localhost' ||
      window.location.protocol === 'tauri:' ||
      navigator.userAgent.includes('Tauri')) {
      logger.warn('Detección falló pero parece estar en Tauri, intentando crear ventana directamente...');
      try {
        const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
        const { invoke } = await import('@tauri-apps/api/core');
        const { path } = await import('@tauri-apps/api/path');

        // Guardar PDF temporal
        const tempDir = await path.tempDir();
        const tempFilePath = await path.join(tempDir, `preview_${Date.now()}_${filename}`);
        
        // Convertir blob a base64 usando FileReader (más eficiente)
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            if (typeof reader.result === 'string') {
              const base64String = reader.result.split(',')[1] || reader.result;
              resolve(base64String);
            } else {
              reject(new Error('Error al convertir blob a base64'));
            }
          };
          reader.onerror = reject;
          reader.readAsDataURL(pdfBlob);
        });

        await invoke('plugin:fs|write_file', {
          path: tempFilePath,
          contents: base64,
          options: { encoding: 'base64' }
        });

        // Crear ventana simple con el PDF
        const webview = new WebviewWindow(`pdf-preview-${Date.now()}`, {
          url: pdfUrl,
          title: `Previsualización: ${filename}`,
          width: 1000,
          height: 800,
          center: true,
        });

        logger.info('✓ Ventana de Tauri creada como último recurso', { filename });
        return;
      } catch (fallbackError: any) {
        logger.error('Error en fallback de Tauri', { error: fallbackError?.message });
        // Continuar con método web normal
      }
    }

    // Intentar abrir en nueva ventana
    logger.debug('Intentando abrir PDF en nueva ventana...');
    const newWindow = window.open(pdfUrl, '_blank');

    if (newWindow) {
      logger.info(`PDF abierto exitosamente en nueva ventana`, { filename });

      // Limpiar URL después de un tiempo
      setTimeout(() => {
        URL.revokeObjectURL(pdfUrl);
        logger.debug('URL del blob revocada');
      }, 1000);
    } else {
      logger.warn(`No se pudo abrir ventana nueva (posible bloqueador de popups)`, { filename });

      // Intentar descarga directa como fallback
      logger.debug('Intentando descarga directa como fallback...');
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      logger.info(`PDF descargado directamente como fallback`, { filename });

      // Limpiar URL después de un tiempo
      setTimeout(() => {
        URL.revokeObjectURL(pdfUrl);
        logger.debug('URL del blob revocada');
      }, 1000);
    }
  } catch (error: any) {
    logger.error(`Error al generar/abrir PDF: ${error.message}`, {
      filename,
      error: error.toString(),
      stack: error.stack
    });
    throw error;
  }
}

/** Formato de reporte reutilizable: exportar una tabla a PDF (mismo estilo que reportes del sistema) */
export interface OpcionesReporteTablaPDF {
  titulo: string;
  columnas: { field: string; headerName: string }[];
  rows: Record<string, unknown>[];
  nombreArchivo?: string;
  usuario?: string | null;
}

function formatCellValue(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return format(value, "dd/MM/yyyy");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export async function generarReporteTablaPDF(opciones: OpcionesReporteTablaPDF) {
  const { titulo, columnas, rows, usuario } = opciones;
  const nombreArchivo =
    opciones.nombreArchivo ||
    `Reporte_${format(new Date(), "ddMMyyyy_HHmm")}.pdf`;

  if (!columnas.length || !rows.length) {
    logger.warn("generarReporteTablaPDF: sin columnas o sin filas");
    return;
  }

  const useLandscape = columnas.length > 6;
  const doc = new jsPDF(useLandscape ? "landscape" : "portrait");

  let yPos = await addHeader(doc, titulo);

  const headRow = columnas.map((c) => c.headerName);
  const body = rows.map((row) =>
    columnas.map((col) => formatCellValue(row[col.field]))
  );

  autoTable(doc, {
    startY: yPos,
    head: [headRow],
    body,
    theme: "grid",
    headStyles: {
      fillColor: [200, 200, 200],
      textColor: [0, 0, 0],
      fontStyle: "bold",
      fontSize: 9,
    },
    styles: { fontSize: 8 },
  });

  addFooter(doc, usuario ?? undefined);
  await previewAndSavePDF(doc, nombreArchivo);
}

// Función helper para obtener estilos de totales en gamas de grises
function getTotalStyles() {
  return {
    fillColor: [220, 220, 220], // Gris claro
    textColor: [0, 0, 0], // Negro
    fontStyle: "bold"
  };
}

// Generar Contrato de Venta
export async function generarContratoVenta(datosVenta: any) {
  const doc = new jsPDF();

  let yPos = await addHeader(
    doc,
    `CONTRATO DE COMPRAVENTA Nº ${datosVenta.numeroVenta}`
  );

  // Información de la fracción y lote
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(
    `FRACCIÓN ${datosVenta.fraccion} - MANZANA: ${datosVenta.manzana} LOTE ${datosVenta.lote}`,
    20,
    yPos
  );
  yPos += 7;

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`CTA.CTE.CTRAL.${datosVenta.cuentaCatastral}`, 20, yPos);
  yPos += 10;

  // Superficie y linderos
  doc.setFont("helvetica", "bold");
  doc.text("SUPERFICIE Y LINDEROS:", 20, yPos);
  yPos += 6;
  doc.setFont("helvetica", "normal");
  doc.text(
    `N: Mide ${datosVenta.superficie.frente}m y linda con ${datosVenta.linderos.norte}`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `S: Mide ${datosVenta.superficie.fondo}m y linda con ${datosVenta.linderos.sur}`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `E: Mide ${datosVenta.superficie.ladoA}m y linda con ${datosVenta.linderos.este}`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `O: Mide ${datosVenta.superficie.ladoB}m y linda con ${datosVenta.linderos.oeste}`,
    20,
    yPos
  );
  yPos += 10;

  // Compradora
  doc.setFont("helvetica", "bold");
  doc.text("COMPRADORA:", 20, yPos);
  yPos += 6;
  doc.setFont("helvetica", "normal");
  doc.text(
    `${datosVenta.cliente.nombre} ${datosVenta.cliente.apellido}`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `En la Ciudad de Asunción, a los ${new Date().getDate()} días del mes de ${new Date().toLocaleDateString(
      "es-ES",
      { month: "long" }
    )} de ${new Date().getFullYear()}`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `C.I.Nº ${datosVenta.cliente.ci}, ${datosVenta.cliente.estadoCivil}, en adelante LA COMPRADORA, domiciliado`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `en ${datosVenta.cliente.direccion}, convienen en suscribir el presente contrato de compraventa`,
    20,
    yPos
  );
  yPos += 5;
  doc.text("de terreno, sujeto a las siguientes cláusulas:", 20, yPos);
  yPos += 10;

  // Cláusulas
  const clausulas = [
    {
      titulo: "PRIMERA:",
      texto: `EL VENDEDOR vende A LA COMPRADORA un lote baldío individualizado como LOTE Nº ${datosVenta.lote} de la MANZANA ${datosVenta.manzana} de la FRACCIÓN ${datosVenta.fraccion}, con CTA.CTE.CTRAL. ${datosVenta.cuentaCatastral} que se desprende de la FINCA MADRE Nº ${datosVenta.fincaMadre} del DISTRITO ${datosVenta.distrito}, aprobado como loteamiento por Resolución Nº ${datosVenta.resolucionMunicipal} de la Municipalidad en fecha ${datosVenta.fechaResolucion}.`,
    },
    {
      titulo: "SEGUNDA:",
      texto: `La venta se realiza por la suma de ${formatCurrency(
        datosVenta.precioTotal
      )} Guaraníes (${datosVenta.precioTotalLetras
        }), que deberá abonar al VENDEDOR en la siguiente forma: en este acto la entrega del 5% equivalente a ${formatCurrency(
          datosVenta.entradaInicial
        )} Guaraníes como señal y a cuenta del precio, y el saldo restante de ${formatCurrency(
          datosVenta.saldoRestante
        )} Guaraníes en ${datosVenta.cantidadCuotas
        } Cuotas mensuales y consecutivas de ${formatCurrency(
          datosVenta.montoCuota
        )} Guaraníes cada una, con vencimiento el día ${datosVenta.diaVencimiento
        } de cada mes.`,
    },
    {
      titulo: "TERCERA:",
      texto: `Los pagos deberán hacerse del 1 al 10 de cada mes, por medio de transferencia bancaria a la cuenta del vendedor cuyos datos bancarios serán proporcionados. La empresa designa como ADMINISTRADORA, en depósito y en las oficinas de ${EMPRESA.nombre}, en ${EMPRESA.direccion} – Asunción. Empresa que es designada por el vendedor como ADMINISTRADORA, para el cobro de las cuotas oficiales de la empresa.`,
    },
    {
      titulo: "CUARTA:",
      texto: `El mero vencimiento del plazo fijado en la cláusula tercera, constituirá en mora a la compradora, sin necesidad de requerimiento judicial o extrajudicial alguno y los gastos de reclamo de cuotas atrasadas serán por cuenta exclusiva de la compradora. Las cuotas en mora tendrán un reajuste del 3% por cada mes de atraso.`,
    },
    {
      titulo: "QUINTA:",
      texto: `La falta de pago de las cuotas, consecutivas o no, conforme a la ley de loteamiento producirá la rescisión del presente contrato, de pleno derecho, con la pérdida de las cuotas ya abonadas quedando facultado el vendedor a tomar posesión del lote y pedir el levantamiento de la inscripción en este contrato en las instituciones correspondientes.`,
    },
    {
      titulo: "SEXTA:",
      texto: `Si el contrato se rescindiere por falta de pago, las mejoras introducidas por la compradora serán de su propiedad, y podrá retirarlas en el plazo de 30 días, vencido dicho plazo, las mejoras quedarán en el mismo lote, por el vendedor sin derecho facultados a levantarlas. Si este no lo retira en ese plazo, la Administradora y el vendedor quedan liberados de toda responsabilidad.`,
    },
    {
      titulo: "SÉPTIMA:",
      texto: `En caso de que se levantasen las mejoras, haya riesgo de que se pierda todo el valor económico de los materiales, el lote se subastará con las mismas, y con lo producido se liquidará el precio obtenido de la subasta se descontará también el monto correspondiente al excedente de titular de las mejoras. En la liquidación final del precio obtenido de la subasta se descontará también el monto correspondiente a la cláusula 4ta. Más los gastos.`,
    },
  ];

  clausulas.forEach((clausula) => {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.text(clausula.titulo, 20, yPos);
    yPos += 6;

    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(clausula.texto, 170);
    doc.text(lines, 20, yPos);
    yPos += lines.length * 5 + 5;
  });

  // Firmas
  if (yPos > 220) {
    doc.addPage();
    yPos = 20;
  }

  yPos += 20;
  doc.line(30, yPos, 90, yPos);
  doc.line(120, yPos, 180, yPos);
  yPos += 5;
  doc.text("EL VENDEDOR", 45, yPos);
  doc.text("LA COMPRADORA", 130, yPos);

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);

  previewAndSavePDF(doc, `Contrato_${datosVenta.numeroVenta}.pdf`);
}

// Generar reporte: Saldo por Fracción
export async function generarReporteSaldoPorFraccion(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = await addHeader(doc, "Saldo por Fracción");

  doc.setFontSize(10);
  // Mostrar número y nombre de la fracción
  let fraccionTexto = "-";
  if (datos.fraccionNumero || datos.fraccionNombre) {
    const numero = datos.fraccionNumero || datos.fraccion || "";
    const nombre = datos.fraccionNombre || "";
    fraccionTexto = nombre ? `${numero} - ${nombre}` : numero;
  } else if (datos.fraccion) {
    fraccionTexto = datos.fraccion.toString();
  }
  doc.text(`Fracción: ${fraccionTexto}`, 20, yPos);
  doc.text(
    `Corte: ${datos.fechaCorte || format(new Date(), "dd/MM/yyyy")}`,
    120,
    yPos
  );
  yPos += 8;

  const body = (datos.lotes || []).map((l: any, idx: number) => {
    const isSold = l.estado && l.estado.toLowerCase().includes("vend");
    return [
      (idx + 1).toString(),
      l.manzana || "-",
      l.lote || "-",
      l.estado || "-",
      isSold ? l.cliente || "-" : "-",
      isSold ? l.cuotasNoPagadas || "-" : "-",
      formatCurrency(l.montoARecaudar || l.precioTotal || 0),
    ];
  });

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "N°",
        "Manzana",
        "Lote",
        "Estado",
        "Cliente",
        "Cuotas no cobradas",
        "Monto a recaudar",
      ],
    ],
    body,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold", fontSize: 9 },
    styles: { fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 25 },
      2: { cellWidth: 25 },
      3: { cellWidth: 30 },
      4: { cellWidth: 60 },
      5: { cellWidth: 50 },
      6: { cellWidth: 35, halign: "right" },
    },
  });

  // Totales
  const total = (datos.lotes || []).reduce(
    (s: number, l: any) =>
      s + (Number(l.montoARecaudar || l.precioTotal || 0) || 0),
    0
  );
  const finalY = (doc as any).lastAutoTable
    ? (doc as any).lastAutoTable.finalY || 20
    : 20;
  doc.setFont("helvetica", "bold");
  doc.text(
    `Total a recaudar: ${formatCurrency(total)}`,
    doc.internal.pageSize.getWidth() - 90,
    finalY + 10
  );

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc,
    `Saldo_Fraccion_${(datos.fraccion || "fraccion")
      .toString()
      .replace(/\s+/g, "_")}_${format(
        new Date(datos.fechaCorte || new Date()),
        "ddMMyyyy"
      )}.pdf`
  );
}

// Generar Plan de Pagos (desde Ventas)
export async function generarPlanPagosPDF(datos: any) {
  logger.info('Iniciando generación de Plan de Pagos PDF', {
    cliente: datos.cliente,
    cantidadCuotas: datos.cantidadCuotas || datos.cuotas?.length || 0
  });

  const doc = new jsPDF();

  logger.debug('Agregando header al PDF');
  let yPos = await addHeader(doc, "Plan de Pagos");

  // Información de la venta
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");

  if (datos.cliente) {
    doc.text(`Cliente: ${datos.cliente}`, 20, yPos);
    yPos += 6;
  }

  doc.text(`Fecha de emisión: ${format(new Date(), "dd/MM/yyyy")}`, 20, yPos);
  yPos += 6;

  doc.text(`Cantidad de cuotas: ${datos.cantidadCuotas || 0}`, 20, yPos);
  yPos += 6;

  if (datos.fechaInicio) {
    doc.text(`Fecha inicio: ${datos.fechaInicio}`, 20, yPos);
    yPos += 6;
  }

  yPos += 10;

  const body = (datos.cuotas || []).map((c: any) => {
    // Formatear fecha si viene en formato ISO
    let fechaDisplay = c.fecha_vencimiento || '-';
    if (fechaDisplay.includes('-')) {
      const parts = fechaDisplay.split('-');
      if (parts.length === 3) {
        fechaDisplay = `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
    }

    return [
      c.numero_cuota,
      fechaDisplay,
      formatCurrency(c.capital || 0),
      formatCurrency(c.interes || 0),
      formatCurrency(c.iva || 0),
      formatCurrency(c.total || 0),
      c.estado || "Pendiente"
    ];
  });

  logger.debug('Configurando tabla de cuotas', {
    numCuotas: body.length
  });

  // Preparar foot (totales) si existen
  const foot = datos.totales ? [[
    "TOTALES",
    "",
    formatCurrency(datos.totales.capital || 0),
    formatCurrency(datos.totales.interes || 0),
    formatCurrency(datos.totales.iva || 0),
    formatCurrency(datos.totales.total || 0),
    ""
  ]] : undefined;

  // Usar foot en la misma tabla para garantizar alineación perfecta
  // Dejar que autoTable calcule los anchos automáticamente
  // Solo especificamos alineación, sin especificar cellWidth para que autoTable calcule
  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Cuota",
        "Vencimiento",
        "Capital",
        "Interés",
        "IVA",
        "Total",
        "Estado"
      ],
    ],
    body,
    foot: foot,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold", fontSize: 9 },
    footStyles: { fillColor: [230, 230, 230], textColor: [0, 0, 0], fontStyle: "bold", fontSize: 8 },
    styles: { fontSize: 8 },
    margin: { left: 20, right: 20 },
    columnStyles: {
      0: { halign: "center" },  // Cuota
      1: { halign: "center" },  // Vencimiento
      2: { halign: "right" },   // Capital
      3: { halign: "right" },   // Interés
      4: { halign: "right" },   // IVA
      5: { halign: "right", fontStyle: "bold" }, // Total
      6: { halign: "center" },  // Estado
      },
      didParseCell: function (data) {
      // Fusionar las dos primeras celdas en la fila de foot para el texto "TOTALES"
      if (data.section === 'foot' && data.row.index === 0 && data.column.index === 0) {
          data.cell.colSpan = 2;
        }
      }
    });

  logger.debug('Agregando footer al PDF');
  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  
  const filename = `Plan_Pagos_${format(new Date(), "ddMMyyyy_HHmm")}.pdf`;
  logger.info('Plan de Pagos PDF generado, abriendo previsualización', { filename });
  await previewAndSavePDF(doc, filename);
}
export async function generarComparativoCobranza(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = await addHeader(doc, "Comparativo de Cobranzas (Ideal vs Real) por Fracción");

  doc.setFontSize(10);
  doc.text(`Desde: ${datos.desde || "-"}`, 20, yPos);
  doc.text(`Hasta: ${datos.hasta || "-"}`, 120, yPos);
  yPos += 10;

  // Agrupar por fracción
  for (const fraccionData of datos.comparativo || []) {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.text(`Fracción: ${fraccionData.fraccionNumero} ${fraccionData.fraccion}`, 20, yPos);
    yPos += 7;
    doc.setFont("helvetica", "normal");

    const rows = (fraccionData.meses || []).map((r: any) => {
      const diff = (r.cobranzaReal || 0) - (r.cobranzaIdeal || 0);
      return [
        r.mes,
        formatCurrency(r.cobranzaIdeal || 0),
        formatCurrency(r.cobranzaReal || 0),
        formatCurrency(diff),
      ];
    });

    autoTable(doc, {
      startY: yPos,
      head: [["Mes", "Cobranza Ideal", "Cobranza Real", "Diferencia"]],
      body: rows,
      theme: "grid",
      headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
      styles: { fontSize: 8 },
      columnStyles: {
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "right" },
      },
    });

    // Totales por fracción
    const totalIdeal = (fraccionData.meses || []).reduce(
      (s: number, r: any) => s + (r.cobranzaIdeal || 0),
      0
    );
    const totalReal = (fraccionData.meses || []).reduce(
      (s: number, r: any) => s + (r.cobranzaReal || 0),
      0
    );
    const totalDiff = totalReal - totalIdeal;

    const finalY = (doc as any).lastAutoTable
      ? (doc as any).lastAutoTable.finalY || yPos
      : yPos;
    doc.setFont("helvetica", "bold");
    doc.text(`Total Ideal: ${formatCurrency(totalIdeal)}`, 20, finalY + 10);
    doc.text(`Total Real: ${formatCurrency(totalReal)}`, 100, finalY + 10);
    doc.text(`Diferencia: ${formatCurrency(totalDiff)}`, 180, finalY + 10);
    doc.setFont("helvetica", "normal");

    yPos = finalY + 20;
  }

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Comparativo_Cobranza_${format(new Date(), "ddMMyyyy")}.pdf`);
}

// Generar Estado de Cuenta
export async function generarEstadoCuenta(datos: any) {
  const doc = new jsPDF();

  let yPos = await addHeader(doc, "Estado de cuenta");

  // Información del cliente
  doc.setFontSize(10);
  doc.text(`Cliente: ${datos.cliente.nombre}`, 20, yPos);
  doc.text(`Cuenta: ${datos.numeroVenta}`, 120, yPos);
  yPos += 6;
  doc.text(`Venta: ${datos.numeroVenta}`, 20, yPos);
  doc.text(`Manzana: ${datos.manzana}  Lote: ${datos.lote}`, 120, yPos);
  yPos += 10;

  // Tabla de cuotas
  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Cuota",
        "Mes",
        "Importe",
        "Interés",
        "IVA a Pagar",
        "Total",
        "Fec. Pago",
        "Estado",
        "Saldo",
      ],
    ],
    body: datos.cuotas.map((c: any) => {
      const estado = c.estado || (c.fechaPago ? 'Pagada' : 'Pendiente');
      return [
        c.numero,
        c.mes,
        formatCurrency(c.importe),
        formatCurrency(c.interes),
        formatCurrency(c.iva || 0),
        formatCurrency(c.total),
        c.fechaPago || "-",
        estado,
        formatCurrency(c.saldo),
      ];
    }),
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 8 },
    columnStyles: {
      7: { cellWidth: 30 }, // Estado column
    },
  });

  // Agregar totales
  const finalY = (doc as any).lastAutoTable?.finalY || yPos + 20;
  let totalY = finalY + 10;

  // Calcular totales usando el estado de cada cuota
  const cuotasPagadas = datos.cuotas.filter((c: any) => {
    const estado = c.estado || (c.fechaPago ? 'Pagada' : 'Pendiente');
    return estado === 'Pagada';
  });

  const cuotasPendientes = datos.cuotas.filter((c: any) => {
    const estado = c.estado || (c.fechaPago ? 'Pagada' : 'Pendiente');
    return estado !== 'Pagada';
  });

  // Usar totales del backend si están disponibles, sino calcular
  const totales = {
    totalImporte: datos.cuotas.reduce((sum: number, c: any) => sum + (c.importe || 0), 0),
    totalInteres: datos.cuotas.reduce((sum: number, c: any) => sum + (c.interes || 0), 0),
    totalIva: datos.cuotas.reduce((sum: number, c: any) => sum + (c.iva || 0), 0),
    totalCuotas: datos.cuotas.reduce((sum: number, c: any) => sum + (c.total || 0), 0),
    totalPagado: datos.total_pagado !== undefined
      ? datos.total_pagado
      : cuotasPagadas.reduce((sum: number, c: any) => sum + (c.total || 0), 0),
    totalAdeudado: datos.total_adeudado !== undefined
      ? datos.total_adeudado
      : cuotasPendientes.reduce((sum: number, c: any) => sum + (c.saldo || c.total || 0), 0)
  };

  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("RESUMEN:", 20, totalY);
  totalY += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Total Importe: ${formatCurrency(totales.totalImporte)}`, 25, totalY);
  totalY += 5;
  doc.text(`Total Interés: ${formatCurrency(totales.totalInteres)}`, 25, totalY);
  totalY += 5;
  doc.text(`Total IVA: ${formatCurrency(totales.totalIva)}`, 25, totalY);
  totalY += 5;
  doc.setFont("helvetica", "bold");
  doc.text(`Total Cuotas: ${formatCurrency(totales.totalCuotas)}`, 25, totalY);
  totalY += 5;
  doc.text(`Total Pagado: ${formatCurrency(totales.totalPagado)}`, 25, totalY);
  totalY += 5;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(200, 0, 0);
  doc.text(`Total Adeudado: ${formatCurrency(totales.totalAdeudado)}`, 25, totalY);
  doc.setTextColor(COLORS.text);

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Estado_Cuenta_${datos.cliente.nombre.replace(/\s+/g, '_')}.pdf`);
}

// Generar Planilla de Caja
export async function generarPlanillaCaja(cierre: CierreCaja, cobranzas: Pago[]) {
  const doc = new jsPDF("landscape");

  let yPos = await addHeader(doc, "Planilla de Caja");

  // Información del cierre
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(`Planilla N°: ${cierre.numeroPlanilla}`, 20, yPos);
  doc.text(
    `Fecha de Cierre: ${format(new Date(cierre.fechaCierre), "dd/MM/yyyy")}`,
    120,
    yPos
  );
  doc.text(`Hora: ${cierre.horaCierre}`, 220, yPos);
  yPos += 6;

  doc.setFont("helvetica", "normal");
  doc.text(`Usuario: ${cierre.usuarioNombre}`, 20, yPos);
  doc.text(`Total Cobranzas: ${cierre.cantidadCobranzas}`, 120, yPos);
  yPos += 10;

  // Tabla de cobranzas
  const tableData = cobranzas.map((pago, index) => [
    (index + 1).toString(),
    format(new Date(pago.fecha), "dd/MM/yyyy"),
    pago.clienteNombre || `Cliente ${pago.clienteId || ""}`,
    pago.numeroVenta || `Venta ${pago.ventaId || ""}`,
    pago.concepto || "",
    pago.cuotaNumero ? `Cuota ${pago.cuotaNumero}` : `Cuota ${pago.cuotaId || ""}`,
    formatCurrency(pago.importeCuota),
    formatCurrency(pago.iva),
    formatCurrency(pago.interes),
    formatCurrency(pago.total),
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "N°",
        "Fecha",
        "Cliente",
        "Venta",
        "Concepto",
        "Cuota",
        "Importe",
        "IVA",
        "Interés",
        "Total",
      ],
    ],
    body: tableData,
    foot: [
      [
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "TOTAL:",
        formatCurrency(cierre.totalCobranzas),
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold", fontSize: 8 },
    footStyles: { fillColor: [220, 220, 220], textColor: [0, 0, 0], fontStyle: "bold", fontSize: 9 },
    styles: { fontSize: 7 },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 22 },
      2: { cellWidth: 40 },
      3: { cellWidth: 25 },
      4: { cellWidth: 35 },
      5: { cellWidth: 20 },
      6: { cellWidth: 25, halign: "right" },
      7: { cellWidth: 20, halign: "right" },
      8: { cellWidth: 20, halign: "right" },
      9: { cellWidth: 35, halign: "right" },
    },
  });

  // Observaciones si existen
  if (cierre.observaciones) {
    const finalY = (doc as any).lastAutoTable.finalY || yPos;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Observaciones:", 20, finalY + 10);
    doc.setFont("helvetica", "normal");
    const obsLines = doc.splitTextToSize(cierre.observaciones, 250);
    doc.text(obsLines, 20, finalY + 16);
  }

  const usuario = cierre.usuarioNombre || '';
  addFooter(doc, usuario);

  // Abrir PDF en nueva ventana en lugar de solo descargarlo
  const pdfBlob = doc.output('blob');
  const pdfUrl = URL.createObjectURL(pdfBlob);
  window.open(pdfUrl, '_blank');

  // También ofrecer descarga
  previewAndSavePDF(doc,
    `Planilla_Caja_${cierre.numeroPlanilla}_${format(
      new Date(cierre.fechaCierre),
      "ddMMyyyy"
    )}.pdf`
  );
}

// Generar Informe de Clientes Atrasados
export async function generarClientesAtrasados(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = await addHeader(doc, "Informe de Clientes Atrasados");

  doc.setFontSize(10);
  doc.text(`Fracción: ${datos.fraccion || datos.nombreFraccion || ""}`, 20, yPos);
  doc.text(`Vencidos Hasta el: ${datos.fechaCorte || datos.fecha || ""}`, 240, yPos);
  yPos += 10;

  // Asegurar que datos sea un array
  const clientes = Array.isArray(datos) ? datos : (datos.clientes || []);

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Manzana, Lote y Titular",
        "Meses Vencidos",
        "Última Cuota",
        "Fec. Ult. Pago",
        "Días Atrasados",
        "Pto. Pagado",
        "Precio",
        "Saldo",
        "% Pago",
        "Total Intereses + Multa",
        "Total a Reclamar",
      ],
    ],
    body: clientes.map((c: any) => [
      `${c.manzana || ""}, ${c.lote || ""}\n${c.cliente || c.titular || ""}`,
      c.mesesVencidos || c.mesesAtrasados || "0",
      c.ultimaCuota || c.ultPagada || "-",
      c.fecUltPago || c.fechaUltimoPago || "-",
      c.diasAtrasados || c.atraso || "0",
      formatCurrency(c.ptoPagado || c.totalPagado || 0),
      formatCurrency(c.precio || c.precioVenta || 0),
      formatCurrency(c.saldo || 0),
      `${((c.ptoPagado || 0) / (c.precio || 1) * 100).toFixed(1)}%`,
      formatCurrency(c.totalIntereses || c.intereses || 0),
      formatCurrency(c.totalReclamar || c.totalDeuda || 0),
    ]),
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 6 },
  });

  // Agregar totales
  const finalY = (doc as any).lastAutoTable?.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text("RESUMEN:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);

  const totales = {
    totalPrecio: clientes.reduce((sum: number, c: any) => sum + (c.precio || c.precioVenta || 0), 0),
    totalPagado: clientes.reduce((sum: number, c: any) => sum + (c.ptoPagado || c.totalPagado || 0), 0),
    totalSaldo: clientes.reduce((sum: number, c: any) => sum + (c.saldo || 0), 0),
    totalIntereses: clientes.reduce((sum: number, c: any) => sum + (c.totalIntereses || c.intereses || 0), 0),
    totalReclamar: clientes.reduce((sum: number, c: any) => sum + (c.totalReclamar || c.totalDeuda || 0), 0),
  };

  let totalY = finalY + 18;
  doc.text(`Total Precio: ${formatCurrency(totales.totalPrecio)}`, 25, totalY);
  totalY += 5;
  doc.text(`Total Pagado: ${formatCurrency(totales.totalPagado)}`, 25, totalY);
  totalY += 5;
  doc.text(`Total Saldo: ${formatCurrency(totales.totalSaldo)}`, 25, totalY);
  totalY += 5;
  doc.text(`Total Intereses + Multa: ${formatCurrency(totales.totalIntereses)}`, 25, totalY);
  totalY += 5;
  doc.setFont("helvetica", "bold");
  doc.text(`Total a Reclamar: ${formatCurrency(totales.totalReclamar)}`, 25, totalY);

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Clientes_Atrasados_${datos.fecha || datos.fechaCorte || format(new Date(), "ddMMyyyy")}.pdf`);
}

// Generar Liquidación de Comisión por Vendedor
export async function generarLiquidacionComision(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = await addHeader(doc, "Liquidación de Comisión por Vendedor");

  doc.setFontSize(10);
  doc.text(`Desde el: ${datos.fechaDesde}`, 20, yPos);
  doc.text(`Hasta el: ${datos.fechaHasta}`, 120, yPos);
  yPos += 10;

  // Procesar cada vendedor
  datos.comisiones.forEach((c: any) => {
    // Verificar si necesitamos una nueva página
    if (yPos > 180) {
      doc.addPage();
      yPos = 20;
    }

    // Título del vendedor
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(`${c.vendedor}`, 20, yPos);
    yPos += 8;

    // Preparar datos de la tabla
    const tableData = (c.ventas || []).map((v: any) => [
      `${v.manzana}, ${v.lote} ${v.cliente}`,
      v.cuota?.toString() || '',
      `${v.porcentaje}%`,
      formatCurrency(v.importe),
      v.fechaPago || '',
      formatCurrency(v.comision)
    ]);

    // Crear tabla con autoTable
    if (tableData.length > 0) {
      autoTable(doc, {
        startY: yPos,
        head: [["Manzana, Lote y Cliente", "Cuota", "%", "Importe y Cuota", "Fec. Pago", "Comisión"]],
        body: tableData,
        theme: "grid",
        headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold", fontSize: 9 },
        styles: { fontSize: 8 },
        columnStyles: {
          0: { halign: "left" },   // Manzana, Lote y Cliente
          1: { halign: "center" }, // Cuota
          2: { halign: "center" }, // %
          3: { halign: "right" },  // Importe y Cuota
          4: { halign: "center" }, // Fec. Pago
          5: { halign: "right" }   // Comisión
        },
        margin: { left: 20, right: 20 }
      });

      // Obtener la posición final de la tabla
      const finalY = (doc as any).lastAutoTable?.finalY || yPos + 20;
      yPos = finalY + 8;
    } else {
      // Si no hay ventas, mostrar mensaje
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text("No hay comisiones registradas para este período", 25, yPos);
      yPos += 10;
    }

    // Totales del vendedor
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(`Total Fracción: ${formatCurrency(c.totalFraccion || 0)}`, 140, yPos);
    yPos += 6;
    doc.text(`Total Vendedor: ${formatCurrency(c.totalVendedor || 0)}`, 140, yPos);
    yPos += 12;
  });

  // Total general de todos los vendedores al final (sumar los totales de cada vendedor)
  const totalGeneralTodos = datos.comisiones.reduce((sum: number, c: any) => sum + (c.totalVendedor || 0), 0);
  if (yPos > 180) {
    doc.addPage();
    yPos = 20;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`TOTAL GENERAL (TODOS LOS VENDEDORES): ${formatCurrency(totalGeneralTodos)}`, 20, yPos);
  yPos += 15;

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Liquidacion_Comision_${datos.fechaDesde}_${datos.fechaHasta}.pdf`);
}

// Generar Registro de Lotes por Cliente
export async function generarRegistroLotes(datos: any) {
  const doc = new jsPDF();

  let yPos = await addHeader(doc, "Registro de Lotes por Cliente");

  doc.setFontSize(10);
  doc.text(`Fracción: ${datos.fraccion}`, 20, yPos);
  yPos += 6;
  doc.text(`Manzana: ${datos.manzana}  Lote: ${datos.lote}`, 20, yPos);
  yPos += 6;
  doc.text(`Cliente: ${datos.cliente}`, 20, yPos);
  yPos += 10;

  autoTable(doc, {
    startY: yPos,
    head: [
      ["Fecha", "Cobrador", "Cuota", "Importe", "Interés", "Descuento", "Total", "Fec. Pago", "Saldo"],
    ],
    body: datos.pagos.map((p: any) => [
      p.fecha,
      p.cobrador || "Oficina",
      p.cuota,
      formatCurrency(p.importe),
      formatCurrency(p.interes),
      formatCurrency(p.descuento || 0),
      formatCurrency(p.total),
      p.fechaPago || "-",
      formatCurrency(p.saldo),
    ]),
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 9 },
  });

  // Agregar totales
  const finalY = (doc as any).lastAutoTable?.finalY || yPos + 20;
  let totalY = finalY + 10;

  const totales = {
    totalImporte: datos.pagos.reduce((sum: number, p: any) => sum + (p.importe || 0), 0),
    totalInteres: datos.pagos.reduce((sum: number, p: any) => sum + (p.interes || 0), 0),
    totalDescuento: datos.pagos.reduce((sum: number, p: any) => sum + (p.descuento || 0), 0),
    totalPagado: datos.pagos.reduce((sum: number, p: any) => sum + (p.total || 0), 0),
  };

  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("RESUMEN:", 20, totalY);
  totalY += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Total Importe: ${formatCurrency(totales.totalImporte)}`, 25, totalY);
  totalY += 5;
  doc.text(`Total Interés: ${formatCurrency(totales.totalInteres)}`, 25, totalY);
  totalY += 5;
  doc.text(`Total Descuento: ${formatCurrency(totales.totalDescuento)}`, 25, totalY);
  totalY += 5;
  doc.setFont("helvetica", "bold");
  doc.text(`Total Pagado: ${formatCurrency(totales.totalPagado)}`, 25, totalY);

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Registro_Lotes_${datos.cliente}.pdf`);
}

// Generar Listado de Clientes para Reclamo
export async function generarListadoReclamo(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = await addHeader(doc, "Listado de Clientes para Reclamo");

  doc.setFontSize(10);
  doc.text(`Fracción: ${datos.fraccion} ${datos.nombreFraccion}`, 20, yPos);
  doc.text(`Vencidos Hasta el: ${datos.fechaCorte}`, 240, yPos);
  yPos += 10;
  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Manzana, Lote y Titular",
        "Dirección",
        "Teléfono",
        "Vto Ult Pago",
        "Fec. Ult Pago",
        "Ult Pagada",
        "Ult Atras",
        "Días de Atraso",
        "Importe Cuotas+Iva",
        "Total Pagado",
        "Intereses +Iva",
        "Total Deuda",
        "Observación",
      ],
    ],
    body: datos.reclamos.map((c: any) => [
      `${c.manzana}, ${c.lote}\n${c.cliente}`,
      c.direccion,
      c.telefono,
      c.vtoUltPago,
      c.fecUltPago,
      c.ultPagada,
      c.ultAtras,
      c.atraso,
      formatCurrency(c.importeCuotas),
      formatCurrency(c.totalPagado),
      formatCurrency(c.intereses),
      formatCurrency(c.totalDeuda),
      c.observacion,
    ]),
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 6 },
  });

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Listado_Reclamo_${datos.fecha}.pdf`);
}

// Generar reporte: Ventas por Período
export async function generarVentasPeriodo(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Reporte de Ventas por Período");

  doc.setFontSize(10);
  doc.text(`Período: ${datos.fechaDesde} al ${datos.fechaHasta}`, 20, yPos);
  yPos += 10;

  const tableData = (datos.ventas || []).map((v: any) => [
    v.fecha,
    v.numeroVenta,
    v.fraccion,
    `${v.manzana}-${v.lote}`,
    v.cliente,
    v.vendedor,
    formatCurrency(v.precio),
    formatCurrency(v.descuento),
    formatCurrency(v.iva),
    formatCurrency(v.precioNeto),
    v.cantidadCuotas.toString(),
    v.formaPago,
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Fecha",
        "N° Venta",
        "Fracción",
        "M-L",
        "Cliente",
        "Vendedor",
        "Precio",
        "Descuento",
        "IVA",
        "Precio Neto",
        "Cuotas",
        "Forma Pago",
      ],
    ],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 8 },
  });

  // Totales
  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text("Resumen:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  doc.text(`Total Ventas: ${datos.resumen?.totalVentas || 0}`, 20, finalY + 18);
  doc.text(
    `Monto Total: ${formatCurrency(datos.resumen?.totalMonto || 0)}`,
    20,
    finalY + 26
  );
  doc.text(
    `Total Cuotas: ${datos.resumen?.totalCuotas || 0}`,
    20,
    finalY + 34
  );

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Ventas_Periodo_${datos.fechaDesde}_${datos.fechaHasta}.pdf`);
}

// Generar reporte: Cobranzas por Período
export async function generarCobranzasPeriodo(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Reporte de Cobranzas por Período");

  doc.setFontSize(10);
  doc.text(`Período: ${datos.fechaDesde} al ${datos.fechaHasta}`, 20, yPos);
  yPos += 10;

  const tableData = (datos.cobranzas || []).map((c: any) => [
    c.fecha,
    c.numeroRecibo,
    c.fraccion,
    `${c.manzana}-${c.lote}`,
    c.cliente,
    c.cuota.toString(),
    formatCurrency(c.capital),
    formatCurrency(c.interes),
    formatCurrency(c.iva),
    formatCurrency(c.total),
    c.estado,
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Fecha",
        "N° Recibo",
        "Fracción",
        "M-L",
        "Cliente",
        "Cuota",
        "Capital",
        "Interés",
        "IVA",
        "Total",
        "Estado",
      ],
    ],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 8 },
  });

  // Totales
  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text("Resumen:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Total Cobranzas: ${datos.resumen?.totalCobranzas || 0}`,
    20,
    finalY + 18
  );
  doc.text(
    `Total Cobrado: ${formatCurrency(datos.resumen?.totalCobrado || 0)}`,
    20,
    finalY + 26
  );
  doc.text(
    `Total Capital: ${formatCurrency(datos.resumen?.totalCapital || 0)}`,
    100,
    finalY + 18
  );
  doc.text(
    `Total Interés: ${formatCurrency(datos.resumen?.totalInteres || 0)}`,
    100,
    finalY + 26
  );
  doc.text(
    `Total IVA: ${formatCurrency(datos.resumen?.totalIva || 0)}`,
    100,
    finalY + 34
  );

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc,
    `Cobranzas_Periodo_${datos.fechaDesde}_${datos.fechaHasta}.pdf`
  );
}

// Generar reporte: Consulta de Lotes (Inventario)
export async function generarLotesDisponibles(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Consulta de Lotes");

  doc.setFontSize(10);
  doc.text(
    `Fracción: ${datos.fraccion || datos.nombreFraccion || "Todas"}`,
    20,
    yPos
  );
  yPos += 10;

  const tableData = (datos.lotes || []).map((l: any) => [
    l.fraccion || l.nombreFraccion || "-",
    l.manzana || "-",
    l.lote || l.numero || "-",
    l.cuenta || l.cuentaCatastral || "-",
    l.frente ? `${l.frente} m` : "-",
    l.fondo ? `${l.fondo} m` : "-",
    l.ladoA ? `${l.ladoA} m` : "-",
    l.ladoB ? `${l.ladoB} m` : "-",
    l.superficie ? `${l.superficie} m²` : "-",
    formatCurrency(l.precio || 0),
    l.estado || "-",
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      ["Fracción", "Manzana", "Lote", "Cuenta", "Frente", "Fondo", "Lado A", "Lado B", "Superficie", "Precio", "Estado"],
    ],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 7 },
  });

  // Totales
  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text("RESUMEN:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);

  const totales = {
    totalLotes: datos.lotes?.length || 0,
    totalSuperficie: (datos.lotes || []).reduce((sum: number, l: any) => sum + (Number(l.superficie) || 0), 0),
    valorTotal: (datos.lotes || []).reduce((sum: number, l: any) => sum + (Number(l.precio) || 0), 0),
  };

  let totalY = finalY + 18;
  doc.text(`Total Lotes: ${totales.totalLotes}`, 25, totalY);
  totalY += 5;
  doc.text(`Superficie Total: ${totales.totalSuperficie.toFixed(2)} m²`, 25, totalY);
  totalY += 5;
  doc.setFont("helvetica", "bold");
  doc.text(`Valor Total: ${formatCurrency(totales.valorTotal)}`, 25, totalY);

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Consulta_Lotes_${format(new Date(), "ddMMyyyy")}.pdf`);
}

// Actualizar Consulta Transferencias para usar formato del backend
export async function generarConsultaTransferencias(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Consulta de Transferencias");

  doc.setFontSize(10);
  if (datos.fechaDesde && datos.fechaHasta) {
    doc.text(`Período: ${datos.fechaDesde} al ${datos.fechaHasta}`, 20, yPos);
  } else {
    doc.text(`Fecha: ${format(new Date(), "dd/MM/yyyy")}`, 20, yPos);
  }
  yPos += 10;

  const tableData = (datos.transferencias || []).map((t: any) => [
    t.fecha,
    t.numeroVenta,
    t.fraccion,
    `${t.manzana}-${t.lote}`,
    t.clienteAnterior || "-",
    t.clienteActual,
    formatCurrency(t.precio),
    t.estado,
    t.transferencias?.toString() || "0",
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Fecha",
        "N° Venta",
        "Fracción",
        "M-L",
        "Cliente Anterior",
        "Cliente Actual",
        "Precio",
        "Estado",
        "Transferencias",
      ],
    ],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 8 },
  });

  // Resumen
  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text("Resumen:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Total Transferencias: ${datos.resumen?.totalTransferencias || 0}`,
    20,
    finalY + 18
  );

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc,
    `Consulta_Transferencias_${format(new Date(), "ddMMyyyy")}.pdf`
  );
}

// Generar reporte: Planilla de Caja
export async function generarPlanillaCajaReporte(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Planilla de Caja");

  doc.setFontSize(10);
  doc.text(`Fecha: ${datos.fecha || format(new Date(), "dd/MM/yyyy")}`, 20, yPos);
  yPos += 10;

  const tableData = (datos.cobranzas || []).map((c: any) => {
    const cuota = c.cuota || {};
    return [
      c.numero_recibo || '',
      `${c.fraccion || ''} ${c.manzana || ''}-${c.lote || ''}`,
      c.hora || '0:00',
      c.cliente || '',
      c.concepto || '',
      cuota.numero_cuota ? `${cuota.numero_cuota}/${cuota.total_cuotas || ''}` : '',
      cuota.mes || '',
      formatCurrency(c.importe_cuota || 0),
      formatCurrency(c.interes_cobrado || 0),
      formatCurrency(c.total_cobrado || 0)
    ];
  });

  autoTable(doc, {
    startY: yPos,
    head: [["Venta N°", "F M L", "Hora", "Cliente", "Concepto", "Cuota", "Mes", "Importe", "Interés", "Total"]],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 8 },
  });

  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text("Resumen:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  doc.text(`Total Importe: ${formatCurrency(datos.resumen?.total_cobrado || datos.resumen?.totalCapital || 0)}`, 20, finalY + 18);
  doc.text(`Total Interés: ${formatCurrency(datos.resumen?.total_interes || 0)}`, 20, finalY + 26);
  doc.text(`Total IVA: ${formatCurrency(datos.resumen?.totalIva || 0)}`, 20, finalY + 34);
  doc.setFont("helvetica", "bold");
  doc.text(`Total General: ${formatCurrency(datos.resumen?.total_cobrado || datos.resumen?.totalGeneral || 0)}`, 20, finalY + 42);
  doc.setFont("helvetica", "normal");

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Planilla_Caja_${datos.fecha || format(new Date(), "ddMMyyyy")}.pdf`);
}

// Generar reporte: Cobranzas Realizadas
export async function generarCobranzasRealizadas(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Cobranzas Realizadas");

  doc.setFontSize(10);
  if (datos.fechaDesde && datos.fechaHasta) {
    // Formatear fechas si vienen en formato ISO
    const fechaDesde = datos.fechaDesde.includes('T')
      ? format(new Date(datos.fechaDesde), 'dd/MM/yyyy')
      : datos.fechaDesde;
    const fechaHasta = datos.fechaHasta.includes('T')
      ? format(new Date(datos.fechaHasta), 'dd/MM/yyyy')
      : datos.fechaHasta;
    doc.text(`Período: ${fechaDesde} al ${fechaHasta}`, 20, yPos);
  }
  yPos += 10;

  const tableData = (datos.cobranzas || []).map((c: any) => [
    c.fecha,
    c.fraccion,
    `${c.manzana}-${c.lote}`,
    c.cliente,
    c.numeroRecibo,
    c.cuota?.toString() || '',
    formatCurrency(c.total)
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Fecha", "Fracción", "M-L", "Cliente", "N° Recibo", "Cuota", "Total"]],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 8 },
  });

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Cobranzas_Realizadas_${format(new Date(), "ddMMyyyy")}.pdf`);
}

// Generar reporte: Consulta de Vencimientos
export async function generarConsultaVencimientos(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Consulta de Vencimientos");

  doc.setFontSize(10);
  doc.text(`Vencidos hasta: ${datos.vencidosHasta || format(new Date(), "dd/MM/yyyy")}`, 20, yPos);
  yPos += 10;

  const tableData = (datos.vencimientos || []).map((v: any) => [
    v.vencimiento,
    v.cuota?.toString() || '',
    v.mora?.toString() || '0',
    formatCurrency(v.importe),
    formatCurrency(v.iva),
    formatCurrency(v.interes),
    formatCurrency(v.total)
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Vencimiento", "Cuota", "Mora", "Importe", "IVA", "Intereses", "Total"]],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 8 },
  });

  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text("Resumen:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  const resumen = datos.resumen || {};
  doc.text(`Cantidad de cuotas: ${resumen.cantidadCuotas || 0}`, 20, finalY + 18);
  doc.text(`Importe de cuotas: ${formatCurrency(resumen.totalImporte || 0)}`, 20, finalY + 26);
  doc.text(`Importe de IVA: ${formatCurrency(resumen.totalIva || 0)}`, 20, finalY + 34);
  doc.text(`Intereses: ${formatCurrency(resumen.totalInteres || 0)}`, 20, finalY + 42);
  doc.text(`Total a pagar: ${formatCurrency(resumen.totalGeneral || 0)}`, 20, finalY + 50);

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Consulta_Vencimientos_${format(new Date(), "ddMMyyyy")}.pdf`);
}

// Generar reporte: Planilla General de Rendición al Propietario
export async function generarRendicionPropietario(datos: any) {
  const doc = new jsPDF("portrait");
  let yPos = await addHeader(doc, "Planilla General de Rendición al Propietario");

  doc.setFontSize(10);
  // Formatear fechas si vienen en formato ISO
  const fechaDesde = datos.fechaDesde?.includes('T')
    ? format(new Date(datos.fechaDesde), 'dd/MM/yyyy')
    : datos.fechaDesde || '';
  const fechaHasta = datos.fechaHasta?.includes('T')
    ? format(new Date(datos.fechaHasta), 'dd/MM/yyyy')
    : datos.fechaHasta || '';
  
  // Mostrar información de la fracción si está disponible
  if (datos.fraccionNumero || datos.fraccionNombre) {
    const fraccionTexto = datos.fraccionNombre 
      ? `${datos.fraccionNumero || ''} ${datos.fraccionNombre}`.trim()
      : datos.fraccionNumero || '';
    doc.text(`Fracción: ${fraccionTexto}`, 20, yPos);
    yPos += 6;
  }
  
  doc.text(`Período: ${fechaDesde} al ${fechaHasta}`, 20, yPos);
  yPos += 10;

  // Verificar si hay rendiciones
  const rendiciones = datos.rendiciones || [];
  if (rendiciones.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.text("No se encontraron cobranzas en el período seleccionado.", 20, yPos);
    yPos += 10;
  }

  for (const rendicion of rendiciones) {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.text(`Fracción: ${rendicion.fraccionNumero} ${rendicion.fraccion}`, 20, yPos);
    yPos += 7;
    doc.text(`Comisión por Administración: ${rendicion.comisionPorcentaje}%`, 20, yPos);
    yPos += 7;
    doc.text(`Propietario: ${rendicion.propietario}`, 20, yPos);
    yPos += 7;
    doc.setFont("helvetica", "normal");

    const tableData = (rendicion.pagos || []).map((p: any) => [
      p.fechaPago,
      `${p.manzana}/${p.lote}`,
      p.cliente,
      p.cuota?.toString() || '',
      p.mes,
      formatCurrency(p.importe),
      formatCurrency(p.interes),
      formatCurrency(p.descuentoCapital),
      formatCurrency(p.descuentoInteres),
      formatCurrency(p.total),
      formatCurrency(p.ivaInteres),
      formatCurrency(p.comision),
      formatCurrency(p.neto)
    ]);

    autoTable(doc, {
      startY: yPos,
      head: [["Fecha", "M-L", "Cliente", "Cuota", "Mes", "Importe", "Interés", "Desc. Cap.", "Desc. Int.", "Total", "IVA Int.", "Comisión", "Neto"]],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
      styles: { fontSize: 7 },
    });

    const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
    doc.setFont("helvetica", "bold");
    doc.text("Resumen:", 20, finalY + 10);
    doc.setFont("helvetica", "normal");
    doc.text(`Total Importe: ${formatCurrency(rendicion.totalImporte || 0)}`, 20, finalY + 18);
    doc.text(`Total Interés: ${formatCurrency(rendicion.totalInteres || 0)}`, 20, finalY + 26);
    doc.text(`Total General: ${formatCurrency(rendicion.totalGeneral || 0)}`, 20, finalY + 34);
    doc.text(`Total IVA Interés: ${formatCurrency(rendicion.totalIvaInteres || 0)}`, 20, finalY + 42);
    doc.text(`Total Comisión: ${formatCurrency(rendicion.totalComision || 0)}`, 20, finalY + 50);
    doc.setFont("helvetica", "bold");
    doc.text(`Neto a rendir: ${formatCurrency(rendicion.totalNeto || 0)}`, 20, finalY + 58);
    doc.setFont("helvetica", "normal");

    const deducciones = rendicion.deducciones || {};
    doc.text(`Deducciones legales:`, 20, finalY + 66);
    doc.text(`  IVA s/Comisión: ${formatCurrency(deducciones.ivaComision || 0)}`, 30, finalY + 74);
    doc.text(`  Res. Nº 5Ley 6380 2.4%: ${formatCurrency(deducciones.resolucion6380 || 0)}`, 30, finalY + 82);
    doc.text(`Total Deducciones: ${formatCurrency(deducciones.totalDeducciones || 0)}`, 20, finalY + 90);
    doc.setFont("helvetica", "bold");
    doc.text(`Total a rendir: ${formatCurrency(deducciones.netoRendir || 0)}`, 20, finalY + 98);
    doc.setFont("helvetica", "normal");

    yPos = finalY + 110;
  }

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  // Usar fechas formateadas para el nombre del archivo
  const fechaDesdeFile = datos.fechaDesde?.replace(/-/g, '') || format(new Date(), "yyyyMMdd");
  const fechaHastaFile = datos.fechaHasta?.replace(/-/g, '') || format(new Date(), "yyyyMMdd");
  previewAndSavePDF(doc, `Rendicion_Propietario_${fechaDesdeFile}_${fechaHastaFile}.pdf`);
}

// Generar reporte: Presupuesto de Cobranza
export async function generarPresupuestoCobranza(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Presupuesto de Cobranza");

  doc.setFontSize(10);
  // Formatear mes si viene en formato YYYY-MM
  let mesFormateado = datos.mes || format(new Date(), "yyyy-MM");
  if (mesFormateado.match(/^\d{4}-\d{2}$/)) {
    const [año, mes] = mesFormateado.split('-');
    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    mesFormateado = `${meses[parseInt(mes) - 1]} ${año}`;
  }
  doc.text(`Mes: ${mesFormateado}`, 20, yPos);
  yPos += 10;

  const tableData = (datos.cuotas || []).map((c: any) => [
    c.fraccion,
    `${c.manzana}-${c.lote}`,
    c.cliente,
    c.cuota?.toString() || '',
    c.fechaVencimiento,
    formatCurrency(c.importe),
    formatCurrency(c.iva),
    formatCurrency(c.interes),
    formatCurrency(c.total)
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Fracción", "M-L", "Cliente", "Cuota", "Vencimiento", "Importe", "IVA", "Interés", "Total"]],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 8 },
  });

  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  const resumen = datos.resumen || {};
  doc.setFont("helvetica", "bold");
  doc.text("Resumen:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  doc.text(`Cantidad de cuotas: ${resumen.cantidadCuotas || 0}`, 20, finalY + 18);
  doc.text(`Importe de cuotas: ${formatCurrency(resumen.totalImporte || 0)}`, 20, finalY + 26);
  doc.text(`Importe de IVA: ${formatCurrency(resumen.totalIva || 0)}`, 20, finalY + 34);
  doc.text(`Intereses: ${formatCurrency(resumen.totalInteres || 0)}`, 20, finalY + 42);
  doc.text(`Total a pagar: ${formatCurrency(resumen.totalGeneral || 0)}`, 20, finalY + 50);

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Presupuesto_Cobranza_${datos.mes || format(new Date(), "yyyy-MM")}.pdf`);
}

// Generar reporte: Clientes por Fracción
export async function generarClientesPorFraccion(datos: any) {
  const doc = new jsPDF("portrait");
  let yPos = await addHeader(doc, "Clientes por Fracción");

  for (const fraccion of datos.fracciones || []) {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.text(`Fracción: ${fraccion.fraccionNumero} ${fraccion.fraccion}`, 20, yPos);
    yPos += 10;

    const tableData = (fraccion.clientes || []).map((c: any) => [
      c.cliente,
      `${c.manzana}-${c.lote}`,
      c.numeroVenta,
      formatCurrency(c.precio)
    ]);

    autoTable(doc, {
      startY: yPos,
      head: [["Cliente", "M-L", "Venta N°", "Precio"]],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
      styles: { fontSize: 9 },
    });

    yPos = ((doc as any).lastAutoTable?.finalY || yPos) + 20;
  }

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Clientes_Por_Fraccion_${format(new Date(), "ddMMyyyy")}.pdf`);
}

// Generar reporte: Consulta de Fracciones
export async function generarConsultaFracciones(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Consulta de Fracciones");

  const tableData = (datos.fracciones || []).map((f: any) => [
    f.nombre || '',
    f.numero?.toString() || '',
    f.numeroFinca || '',
    f.numeroPadron || '',
    f.departamento || '',
    f.distrito || '',
    f.superficieLotes?.toLocaleString('es-PY') || '0',
    f.cantidadManzanas?.toString() || '0'
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Nombre", "Número", "Finca", "Padrón", "Dpto.", "Distrito", "Sup. Lotes", "Sup. C"]],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 8 },
  });

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Consulta_Fracciones_${format(new Date(), "ddMMyyyy")}.pdf`);
}

// Generar reporte: Cuadro Anual de Ingresos
export async function generarCuadroAnualIngresos(datos: any) {
  const doc = new jsPDF("portrait");
  let yPos = await addHeader(doc, "Cuadro Anual de Ingresos");

  doc.setFontSize(10);
  doc.text(`Año: ${datos.anio || new Date().getFullYear()}`, 20, yPos);
  yPos += 10;

  const tableData = (datos.ingresos || []).map((i: any) => [
    i.mesNombre,
    i.cantidadCobranzas?.toString() || '0',
    formatCurrency(i.totalIngresos)
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Mes", "Cantidad Cobranzas", "Total Ingresos"]],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 10 },
  });

  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text(`Total Anual: ${formatCurrency(datos.totalAnual || 0)}`, 20, finalY + 10);

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Cuadro_Anual_Ingresos_${datos.anio || new Date().getFullYear()}.pdf`);
}

// Generar reporte: Documentos a cobrar
export async function generarDocumentosCobrar(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Documentos a cobrar");

  doc.setFontSize(10);
  doc.text(`Vencidos hasta: ${datos.vencidosHasta || format(new Date(), "dd/MM/yyyy")}`, 20, yPos);
  yPos += 10;

  const tableData = (datos.documentos || []).map((d: any) => [
    d.fecha,
    d.cliente,
    d.venta,
    d.fraccion,
    d.manzana,
    d.lote,
    formatCurrency(d.importe)
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Fecha", "Cliente", "Venta", "Fracción", "Manzana", "Lote", "Importe"]],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: "bold" },
    styles: { fontSize: 8 },
  });

  const usuario = datos.usuario || datos.usuarioGenerador || '';
  addFooter(doc, usuario);
  previewAndSavePDF(doc, `Documentos_Cobrar_${format(new Date(), "ddMMyyyy")}.pdf`);
}