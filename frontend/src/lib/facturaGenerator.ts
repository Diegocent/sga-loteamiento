// Generador de facturas con medidas estándar
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency } from "./utils";
import { format } from "date-fns";
import logoImage from "@/assets/logo.png";
import { logger } from "./logger";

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

// Función para detectar si estamos en Tauri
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

    // QUINTO: Intentar importar una API de Tauri para verificar (más confiable)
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
  await previewAndSavePDF(doc, `Factura_${datos.numeroFactura}.pdf`);
  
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
  }>;
  subtotal: number;
  iva5: number;
  iva10: number;
  totalIva: number;
  total: number;
}) {
  // Tamaño de hoja: 15cm alto x 21cm largo (150mm x 210mm)
  // En jsPDF: format: [width, height] donde width es el ancho (horizontal) y height es el alto (vertical)
  // Para 21cm x 15cm: el ancho es 21cm (210mm) y el alto es 15cm (150mm)
  // Como 21cm > 15cm, usamos landscape para que el ancho sea mayor que el alto
  const PAGE_WIDTH = 210; // mm (ancho horizontal - 21cm)
  const PAGE_HEIGHT = 150; // mm (alto vertical - 15cm)
  
  const doc = new jsPDF({
    orientation: "landscape", // Landscape porque el ancho (21cm) es mayor que el alto (15cm)
    unit: "mm",
    format: [PAGE_WIDTH, PAGE_HEIGHT], // 210mm x 150mm (ancho x alto)
  });
  
  // Verificar dimensiones del documento
  logger.debug('Factura creada con dimensiones', {
    width: doc.internal.pageSize.getWidth(),
    height: doc.internal.pageSize.getHeight(),
    expectedWidth: PAGE_WIDTH,
    expectedHeight: PAGE_HEIGHT
  });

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
  // RUC y Tel: 5.2cm desde derecha = 21cm - 5.2cm = 15.8cm = 158mm
  // Pero según las especificaciones, RUC y Tel están en la misma posición vertical que dirección
  const rucX = PAGE_WIDTH - 52; // 158mm
  const telX = PAGE_WIDTH - 52; // 158mm (misma posición que RUC, pero en línea diferente)
  
  // Tabla - inicio a 6.6cm desde arriba
  const tablaInicioY = 66; // 6.6cm desde arriba
  
  // Columnas de la tabla (desde izquierda)
  const colCantX = 20; // 2cm desde izquierda
  const colCantWidth = 10; // 1cm ancho máximo
  
  const colDescX = 30; // 3cm desde izquierda
  const colDescWidth = 100; // 10cm ancho máximo
  
  const colPrecioX = 125; // 12.5cm desde izquierda
  const colPrecioWidth = 20; // 2cm ancho máximo
  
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
  const liquidacionY = PAGE_HEIGHT - 20; // 2cm desde abajo = 15cm - 2cm = 13cm = 130mm
  const liquidacion5X = 55; // 5.5cm desde izquierda
  const liquidacion5Width = 30; // 3cm ancho máximo
  const liquidacion10X = 95; // 9.5cm desde izquierda
  const liquidacion10Width = 38; // 3.8cm ancho máximo
  const liquidacionTotalX = 116; // 11.6cm desde izquierda
  const liquidacionTotalWidth = 55; // 5.5cm ancho máximo

  // Datos del cliente según medidas exactas
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  
  // Fecha de emisión: 4.2cm desde arriba, 4.2cm desde izquierda (solo el valor, sin título)
  doc.text(format(new Date(datos.fechaEmision), "dd/MM/yyyy"), fechaX, fechaY);
  
  // Nombre: 4.8cm desde arriba, 4.8cm desde izquierda
  const nombreCompleto = datos.cliente.razonSocial || 
    `${datos.cliente.nombre || ''} ${datos.cliente.apellido || ''}`.trim();
  doc.text(nombreCompleto, nombreX, nombreY);
  
  // Dirección: 5.3cm desde arriba, 3.2cm desde izquierda
  doc.text(datos.cliente.direccion || '', direccionX, direccionY);
  
  // Contado X: 4cm desde derecha (17cm desde izquierda), misma altura que dirección
  doc.text("X", contadoX, direccionY);
  
  // RUC: 5.2cm desde derecha (15.8cm desde izquierda), misma altura que dirección (solo el valor, sin título)
  doc.text(datos.cliente.ruc || datos.cliente.cedula || '', rucX, direccionY);
  
  // Tel: 5.2cm desde derecha (15.8cm desde izquierda), misma altura que dirección (solo el valor, sin título)
  doc.text(datos.cliente.telefono || '', telX, direccionY);

  // Tabla - inicio a 6.6cm desde arriba
  let yPos = tablaInicioY;
  doc.setFontSize(7);
  
  datos.items.forEach((item, index) => {
    const cantidad = item.cantidad || 1;
    const precioUnitario = item.precioUnitario || 0;
    const iva5 = item.iva5 || 0;
    const iva10 = item.iva10 || 0;
    
    // Exenta = 70% del precio
    const exentas = item.exentas !== undefined ? item.exentas : (precioUnitario * 0.70);
    
    // Bases gravadas: usar las que vienen en el item o calcularlas
    // Si vienen en el item, usarlas; sino calcular desde el IVA
    const baseGravada5 = item.baseGravada5 !== undefined ? item.baseGravada5 : (iva5 > 0 ? (iva5 / 0.05) : 0);
    const baseGravada10 = item.baseGravada10 !== undefined ? item.baseGravada10 : (iva10 > 0 ? (iva10 / 0.10) : 0);

    // Cant.: 2cm desde izquierda, ancho máximo 1cm
    doc.text(cantidad.toString(), colCantX, yPos);
    
    // Descripción: 3cm desde izquierda, ancho máximo 10cm
    const descripcion = item.descripcion || '';
    const descripcionLines = doc.splitTextToSize(descripcion, colDescWidth);
    doc.text(descripcionLines[0], colDescX, yPos);
    
    // Precio unitario: 12.5cm desde izquierda, ancho máximo 2cm
    doc.text(formatCurrency(precioUnitario), colPrecioX, yPos);
    
    // Exenta: 14.2cm desde izquierda, ancho máximo 1.9cm (70% del precio)
    doc.text(formatCurrency(exentas), colExentaX, yPos);
    
    // 5%: 16cm desde izquierda, ancho máximo 1.9cm (base gravada si es 5%)
    doc.text(formatCurrency(baseGravada5), col5X, yPos);
    
    // 10%: 17.5cm desde izquierda, ancho máximo 2.5cm (base gravada si es 10%)
    doc.text(formatCurrency(baseGravada10), col10X, yPos);
    
    yPos += 4; // Espacio entre items

    // Si la descripción tiene más líneas, continuarlas (solo en la columna de descripción)
    for (let i = 1; i < descripcionLines.length; i++) {
      doc.text(descripcionLines[i], colDescX, yPos);
      yPos += 4;
    }
  });

  // Totales
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  
  // SUB TOTAL: misma columna de exenta, 5% y 10%, a 10.9cm desde arriba
  // El usuario dijo "Sub total en la misma columna de exenta, 5% y 10% con 10,9 cm de arriba a abajo"
  // Sin título, solo los valores
  // Calcular subtotales: suma de exentas (70%), bases gravadas 5% y 10% (30%)
  const subtotalExentas = datos.items.reduce((sum, item) => {
    // Usar exenta del item si existe, sino calcular 70% del precio
    return sum + (item.exentas !== undefined ? item.exentas : ((item.precioUnitario || 0) * 0.70));
  }, 0);
  const subtotal5 = datos.items.reduce((sum, item) => {
    // Usar baseGravada5 del item si existe, sino calcular desde IVA
    return sum + (item.baseGravada5 !== undefined ? item.baseGravada5 : ((item.iva5 || 0) / 0.05));
  }, 0);
  const subtotal10 = datos.items.reduce((sum, item) => {
    // Usar baseGravada10 del item si existe, sino calcular desde IVA
    return sum + (item.baseGravada10 !== undefined ? item.baseGravada10 : ((item.iva10 || 0) / 0.10));
  }, 0);
  
  doc.text(formatCurrency(subtotalExentas), colExentaX, subtotalY);
  doc.text(formatCurrency(subtotal5), col5X, subtotalY);
  doc.text(formatCurrency(subtotal10), col10X, subtotalY);
  
  // Total en números: 17.5cm desde izquierda (ancho máximo 2.5cm), 12cm desde arriba
  doc.text(formatCurrency(datos.total), totalNumX, totalNumY);
  
  // Total en letras: 5.8cm desde izquierda, 11.8cm desde arriba, ancho máximo 16cm
  const totalEnLetras = numeroALetras(Math.floor(datos.total));
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  const textoLetras = `${totalEnLetras} guaraníes`;
  const lines = doc.splitTextToSize(textoLetras, totalLetraWidth);
  doc.text(lines, totalLetraX, totalLetraY);

  // Liquidación del IVA: 2cm desde abajo (solo valores, sin títulos)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  
  // 5%: 5.5cm desde izquierda, ancho máximo 3cm (solo el valor, sin "5%:")
  doc.text(formatCurrency(datos.iva5), liquidacion5X, liquidacionY);
  
  // 10%: 9.5cm desde izquierda, ancho máximo 3.8cm (solo el valor, sin "10%:")
  doc.text(formatCurrency(datos.iva10), liquidacion10X, liquidacionY);
  
  // Total: 11.6cm desde izquierda, ancho máximo 5.5cm (solo el valor, sin "TOTAL:")
  doc.text(formatCurrency(datos.totalIva), liquidacionTotalX, liquidacionY);

  // Previsualizar
  await previewAndSavePDF(doc, `Factura_${datos.numeroFactura}.pdf`);
  
  return doc;
}

