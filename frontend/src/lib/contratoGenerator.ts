// Generador de contratos personalizados usando HTML renderizado (preserva estilos CSS)
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { formatCurrency } from "./utils";
import { format } from "date-fns";
import { apiService } from "@/services/api";
import logoImage from "@/assets/logo.png";
import { numeroALetrasGuaranies } from "./numberToWords";

// Función para reemplazar variables en el texto
function reemplazarVariables(texto: string, datosVenta: any, numeroContrato: string = ""): string {
  const cliente = datosVenta.cliente || {};
  const lote = datosVenta.lote || {};
  const manzana = datosVenta.manzana || {};
  const fraccion = datosVenta.fraccion || {};
  const vendedor = datosVenta.vendedor || {};
  const venta = datosVenta.venta || datosVenta;
  
  // Determinar El/La según sexo
  const articulo = cliente.sexo === "F" ? "La" : "El";
  const articuloMin = cliente.sexo === "F" ? "la" : "el";
  
  // Fecha de venta
  const fechaVenta = datosVenta.fecha ? new Date(datosVenta.fecha) : new Date();
  const dia = fechaVenta.getDate();
  const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const mes = meses[fechaVenta.getMonth()];
  const anio = fechaVenta.getFullYear();
  
  // Calcular datos financieros
  const precio = datosVenta.precio || datosVenta.precio_neto || 0;
  const enganche = datosVenta.enganche || (precio * 0.05);
  const porcentajeEnganche = ((enganche / precio) * 100).toFixed(0);
  const saldo = precio - enganche;
  const cantidadCuotas = datosVenta.cantidad_cuotas || datosVenta.cuotas?.length || 120;
  const montoCuota = cantidadCuotas > 0 ? (saldo / cantidadCuotas) : 0;
  
  // Calcular datos del lote
  const cuentaCatastral = lote.cuenta_catastral || datosVenta.cuentaCatastral || "";
  const superficie = lote.superficie || (lote.frente && lote.fondo ? lote.frente * lote.fondo : 0);
  const superficieFormato = superficie > 0 ? `${superficie.toFixed(2)}.` : "[Superficie].";
  
  // Construir texto de límites y linderos
  const limites = [];
  if (lote.frente && lote.lindero_norte) {
    limites.push(`N: Mide ${lote.frente}m y linda con ${lote.lindero_norte}`);
  }
  if (lote.fondo && lote.lindero_sur) {
    limites.push(`S: mide ${lote.fondo}m y linda con ${lote.lindero_sur}`);
  }
  if (lote.lado_a && lote.lindero_este) {
    limites.push(`E: mide ${lote.lado_a}m y linda con ${lote.lindero_este}`);
  }
  if (lote.lado_b && lote.lindero_oeste) {
    limites.push(`O: mide ${lote.lado_b}m y linda con ${lote.lindero_oeste}`);
  }
  const limitesTexto = limites.length > 0 ? limites.join(", ") : "[Límites y linderos]";
  
  return texto
    .replace(/\{cliente_nombre\}/g, cliente.nombre || "")
    .replace(/\{cliente_apellido\}/g, cliente.apellido || "")
    .replace(/\{cliente_ci\}/g, cliente.ci || "")
    .replace(/\{cliente_sexo\}/g, cliente.sexo || "")
    .replace(/\{cliente_estado_civil\}/g, cliente.estado_civil || "")
    .replace(/\{cliente_direccion\}/g, cliente.direccion_particular || cliente.direccion || "")
    .replace(/\{cliente_telefono\}/g, cliente.telefono_particular || cliente.telefono || "")
    .replace(/\{El\/La\}/g, articulo)
    .replace(/\{el\/la\}/g, articuloMin)
    .replace(/\{lote_numero\}/g, String(lote.numero || ""))
    .replace(/\{manzana_numero\}/g, String(manzana.numero || ""))
    .replace(/\{fraccion_nombre\}/g, fraccion.nombre || String(fraccion.numero || ""))
    .replace(/\{precio\}/g, formatCurrency(precio))
    .replace(/\{fecha_venta\}/g, format(fechaVenta, "dd/MM/yyyy"))
    .replace(/\{dia\}/g, String(dia))
    .replace(/\{mes\}/g, mes)
    .replace(/\{anio\}/g, String(anio))
    .replace(/\{vendedor_nombre\}/g, vendedor.nombre || "Sr. [Nombre del Vendedor]")
    .replace(/\{vendedor_ci\}/g, vendedor.ci || "[CI del Vendedor]")
    .replace(/\{vendedor_profesion\}/g, vendedor.profesion || "Comerciante")
    .replace(/\{vendedor_estado_civil\}/g, vendedor.estado_civil || "casado")
    .replace(/\{vendedor_direccion\}/g, vendedor.direccion || "Alberdi 678 c/ Haedo - Asunción")
    .replace(/\{porcentaje_enganche\}/g, porcentajeEnganche)
    .replace(/\{monto_enganche\}/g, formatCurrency(enganche))
    .replace(/\{saldo\}/g, formatCurrency(saldo))
    .replace(/\{cantidad_cuotas\}/g, String(cantidadCuotas))
    .replace(/\{monto_cuota\}/g, formatCurrency(montoCuota))
    .replace(/\{finca_madre\}/g, fraccion.numero_finca || fraccion.finca_madre || "[Número de Finca Madre]")
    .replace(/\{distrito\}/g, fraccion.distrito || "[Distrito]")
    .replace(/\{resolucion_municipal\}/g, fraccion.resolucion_municipal || "[Número de Resolución]")
    .replace(/\{fecha_resolucion\}/g, fraccion.fecha_resolucion ? format(new Date(fraccion.fecha_resolucion), "dd/MM/yyyy") : "[Fecha de Resolución]")
    .replace(/\{cuenta_catastral\}/g, cuentaCatastral)
    .replace(/\{superficie\}/g, superficieFormato)
    .replace(/\{limites_linderos\}/g, limitesTexto)
    .replace(/\{numero_contrato\}/g, String(numeroContrato))
    // Variables para números en letras - formato: (Gs. X) Texto
    .replace(/\{precio_letras\}/g, `(${formatCurrency(precio)}) ${numeroALetrasGuaranies(precio)}`)
    .replace(/\{enganche_letras\}/g, `(${formatCurrency(enganche)}) ${numeroALetrasGuaranies(enganche)}`)
    .replace(/\{saldo_letras\}/g, `(${formatCurrency(saldo)}) ${numeroALetrasGuaranies(saldo)}`)
    .replace(/\{cuota_letras\}/g, `(${formatCurrency(montoCuota)}) ${numeroALetrasGuaranies(montoCuota)}`);
}

// Función para procesar el HTML y asegurar que los estilos se respeten
function processHTML(html: string): string {
  if (!html) return html;
  
  // Crear un elemento temporal para procesar el HTML
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = html;
  
  // Buscar todos los elementos con clases de alineación de Quill y convertirlos a estilos inline
  const elementsWithAlign = tempDiv.querySelectorAll('[class*="ql-align"]');
  elementsWithAlign.forEach((el) => {
    const htmlEl = el as HTMLElement;
    if (htmlEl.classList.contains('ql-align-justify')) {
      htmlEl.style.textAlign = 'justify';
      htmlEl.style.setProperty('text-align', 'justify', 'important');
    } else if (htmlEl.classList.contains('ql-align-left')) {
      htmlEl.style.textAlign = 'left';
      htmlEl.style.setProperty('text-align', 'left', 'important');
    } else if (htmlEl.classList.contains('ql-align-right')) {
      htmlEl.style.textAlign = 'right';
      htmlEl.style.setProperty('text-align', 'right', 'important');
    } else if (htmlEl.classList.contains('ql-align-center')) {
      htmlEl.style.textAlign = 'center';
      htmlEl.style.setProperty('text-align', 'center', 'important');
    }
  });
  
  // También asegurar que los elementos con estilos inline de text-align se mantengan
  const elementsWithStyle = tempDiv.querySelectorAll('[style*="text-align"]');
  elementsWithStyle.forEach((el) => {
    const htmlEl = el as HTMLElement;
    const style = htmlEl.getAttribute('style') || '';
    if (style.includes('text-align')) {
      // Extraer el valor de text-align del style
      const match = style.match(/text-align\s*:\s*([^;]+)/i);
      if (match && match[1]) {
        const alignValue = match[1].trim();
        htmlEl.style.setProperty('text-align', alignValue, 'important');
      }
    }
  });
  
  return tempDiv.innerHTML;
}

// Función para agregar guiones al final de las líneas
function agregarGuionesALinea(html: string): string {
  if (!html) return html;
  
  const tempDiv = document.createElement('div');
  tempDiv.style.width = '100%';
  tempDiv.style.maxWidth = '100%';
  tempDiv.innerHTML = html;
  
  // Procesar todos los párrafos
  const textElements = tempDiv.querySelectorAll('p');
  
  textElements.forEach((el) => {
    const htmlEl = el as HTMLElement;
    if (htmlEl.textContent && htmlEl.textContent.trim()) {
      // Agregar clase para aplicar estilos de guiones
      htmlEl.style.position = 'relative';
      htmlEl.style.textAlign = htmlEl.style.textAlign || 'justify';
      
      // Crear un elemento span para los guiones
      const guionesSpan = document.createElement('span');
      guionesSpan.style.position = 'absolute';
      guionesSpan.style.right = '0';
      guionesSpan.style.whiteSpace = 'nowrap';
      guionesSpan.textContent = '------------------------------------------------';
      guionesSpan.style.opacity = '0.5';
      
      // Insertar los guiones después del contenido
      htmlEl.appendChild(guionesSpan);
    }
  });
  
  return tempDiv.innerHTML;
}

// Generar contrato personalizado usando HTML renderizado
export async function generarContratoPersonalizado(
  datosVenta: any,
  tipoContrato: "contado" | "credito" = "credito"
) {
  // Obtener configuración de contratos
  let contratoConfig: any = null;
  try {
    const config = await apiService.getConfiguracionSistema();
    const configData = (config as { data?: Record<string, unknown> })?.data || config || {};
    const contratos = (configData.contratos as { contado?: any; credito?: any }) || {};
    contratoConfig = contratos[tipoContrato];
  } catch (error) {
    console.error('Error al obtener configuración de contratos:', error);
  }

  // Si no hay contrato personalizado, usar contrato por defecto
  if (!contratoConfig || !contratoConfig.parteGeneral) {
    const { CONTRATO_DEFAULT_CREDITO, CONTRATO_DEFAULT_CONTADO } = await import("./contratoDefault");
    contratoConfig = tipoContrato === "contado" ? CONTRATO_DEFAULT_CONTADO : CONTRATO_DEFAULT_CREDITO;
  }

  // Obtener número de contrato de la venta (ya asignado al crear la venta)
  let numeroContrato = datosVenta.numeroContrato || datosVenta.numero_contrato || datosVenta.numeroVenta || "N/A";

  // Crear un contenedor HTML temporal para renderizar el contrato
  const container = document.createElement('div');
  container.style.width = '210mm'; // A4 width
  container.style.padding = '20mm';
  container.style.fontFamily = 'Arial, sans-serif';
  container.style.fontSize = '11pt';
  container.style.lineHeight = '1.5';
  container.style.color = '#000';
  container.style.backgroundColor = '#fff';

  // Logo (más grande, como en el original)
  const logoDiv = document.createElement('div');
  logoDiv.style.marginBottom = '20px';
  logoDiv.style.textAlign = 'left';
  const logoImg = document.createElement('img');
  logoImg.src = logoImage;
  logoImg.style.height = '80px'; // Aumentado de 50px a 80px
  logoImg.style.width = 'auto';
  logoImg.style.display = 'block';
  logoImg.crossOrigin = 'anonymous';
  logoImg.onerror = () => {
    // Si falla, mostrar placeholder
    const placeholder = document.createElement('div');
    placeholder.style.width = '80px'; // Aumentado también el placeholder
    placeholder.style.height = '80px';
    placeholder.style.backgroundColor = '#0891b2';
    placeholder.style.borderRadius = '4px';
    placeholder.style.display = 'flex';
    placeholder.style.alignItems = 'center';
    placeholder.style.justifyContent = 'center';
    placeholder.style.color = '#fff';
    placeholder.style.fontWeight = 'bold';
    placeholder.style.fontSize = '36px'; // Aumentado el tamaño de la letra
    placeholder.textContent = 'S';
    logoDiv.innerHTML = ''; // Limpiar
    logoDiv.appendChild(placeholder);
  };
  logoDiv.appendChild(logoImg);
  container.appendChild(logoDiv);

  // Parte General
  if (contratoConfig.parteGeneral) {
    const parteGeneralProcesada = reemplazarVariables(contratoConfig.parteGeneral, datosVenta, numeroContrato);
    const parteGeneralHTML = processHTML(parteGeneralProcesada);
    const parteGeneralDiv = document.createElement('div');
    parteGeneralDiv.innerHTML = parteGeneralHTML;
    parteGeneralDiv.style.marginBottom = '20px';
    container.appendChild(parteGeneralDiv);
  }

  // Cláusulas
  if (contratoConfig.clausulas && contratoConfig.clausulas.length > 0) {
    for (const clausula of contratoConfig.clausulas) {
      const clausulaDiv = document.createElement('div');
      clausulaDiv.style.marginBottom = '15px';
      
      // Título
      const tituloProcesado = reemplazarVariables(clausula.titulo || "", datosVenta, numeroContrato);
      const tituloSpan = document.createElement('span');
      tituloSpan.style.fontWeight = 'bold';
      tituloSpan.style.fontSize = '11pt';
      tituloSpan.textContent = tituloProcesado;
      clausulaDiv.appendChild(tituloSpan);
      
      // Contenido
      const contenidoProcesado = reemplazarVariables(clausula.contenido || "", datosVenta, numeroContrato);
      const contenidoHTML = processHTML(contenidoProcesado);
      const contenidoSpan = document.createElement('span');
      contenidoSpan.innerHTML = contenidoHTML;
      contenidoSpan.style.display = 'inline';
      clausulaDiv.appendChild(contenidoSpan);
      
      container.appendChild(clausulaDiv);
    }
  }

  // Parte Final
  if (contratoConfig.parteFinal) {
    const parteFinalProcesada = reemplazarVariables(contratoConfig.parteFinal, datosVenta, numeroContrato);
    const parteFinalHTML = processHTML(parteFinalProcesada);
    const parteFinalDiv = document.createElement('div');
    parteFinalDiv.innerHTML = parteFinalHTML;
    parteFinalDiv.style.marginTop = '30px';
    parteFinalDiv.style.marginBottom = '20px';
    container.appendChild(parteFinalDiv);
  }

  // Firmas
  const firmasDiv = document.createElement('div');
  firmasDiv.style.marginTop = '50px';
  firmasDiv.style.paddingTop = '20px';
  firmasDiv.style.borderTop = '1px solid #000';
  firmasDiv.style.display = 'grid';
  firmasDiv.style.gridTemplateColumns = '1fr 1fr 1fr';
  firmasDiv.style.gap = '20px';
  
  const firmas = ['VENDEDOR', 'ADMINISTRADORA', 'COMPRADOR'];
  firmas.forEach((firma) => {
    const firmaDiv = document.createElement('div');
    firmaDiv.style.textAlign = 'center';
    
    const lineaDiv = document.createElement('div');
    lineaDiv.style.borderBottom = '1px solid #000';
    lineaDiv.style.marginBottom = '5px';
    lineaDiv.style.height = '40px';
    
    const textoDiv = document.createElement('div');
    textoDiv.style.fontWeight = 'bold';
    textoDiv.style.fontSize = '8pt';
    textoDiv.textContent = firma;
    
    firmaDiv.appendChild(lineaDiv);
    firmaDiv.appendChild(textoDiv);
    firmasDiv.appendChild(firmaDiv);
  });
  
  container.appendChild(firmasDiv);

  // Agregar el contenedor al DOM temporalmente (necesario para html2canvas)
  // Debe estar visible pero fuera de la vista del usuario
  container.style.position = 'fixed';
  container.style.top = '0';
  container.style.left = '0';
  container.style.width = '210mm';
  container.style.maxWidth = '210mm';
  container.style.zIndex = '9999';
  container.style.overflow = 'visible';
  container.style.backgroundColor = '#ffffff';
  // Hacer visible pero fuera de la pantalla
  container.style.transform = 'translateX(-10000px)';
  document.body.appendChild(container);

  // Esperar un momento para que el DOM se actualice
  await new Promise(resolve => setTimeout(resolve, 200));

  // Esperar a que las imágenes se carguen
  const images = container.querySelectorAll('img');
  const imagePromises = Array.from(images).map((img) => {
    const imgElement = img as HTMLImageElement;
    if (imgElement.complete && imgElement.naturalHeight !== 0) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      imgElement.onload = () => resolve();
      imgElement.onerror = () => resolve(); // Continuar aunque falle la imagen
      // Timeout de seguridad
      setTimeout(() => resolve(), 3000);
    });
  });

  await Promise.all(imagePromises);
  
  // Esperar un momento más para asegurar que todo esté renderizado
  await new Promise(resolve => setTimeout(resolve, 300));

  // Verificar que el contenedor tenga contenido
  const hasContent = container.innerHTML.trim().length > 0;
  const hasText = container.textContent && container.textContent.trim().length > 0;
  
  if (process.env.NODE_ENV === 'development') {
    console.log('Contenedor HTML generado:');
    console.log('- Tiene HTML:', hasContent);
    console.log('- Tiene texto:', hasText);
    console.log('- Longitud HTML:', container.innerHTML.length);
    console.log('- Longitud texto:', container.textContent?.length || 0);
    console.log('- Primeros 500 caracteres:', container.innerHTML.substring(0, 500));
  }

  if (!hasContent || !hasText) {
    if (container.parentNode) {
      document.body.removeChild(container);
    }
    throw new Error('El contenedor del contrato está vacío. No se puede generar el PDF.');
  }

  try {
    // Convertir HTML a canvas usando html2canvas
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      logging: false,
      letterRendering: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      width: container.scrollWidth,
      height: container.scrollHeight,
      windowWidth: container.scrollWidth,
      windowHeight: container.scrollHeight
    });

    if (process.env.NODE_ENV === 'development') {
      console.log('Canvas generado:', canvas.width, 'x', canvas.height);
    }

    // Crear PDF con jsPDF
    const pdf = new jsPDF({
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait'
    });

    // Definir márgenes
    const marginTop = 10; // Margen superior en mm
    const marginBottom = 15; // Margen inferior en mm
    const marginLeft = 10; // Margen izquierdo en mm
    const marginRight = 10; // Margen derecho en mm
    
    const pageWidth = 210; // Ancho A4 en mm
    const pageHeight = 297; // Alto A4 en mm
    const contentWidth = pageWidth - marginLeft - marginRight; // Ancho disponible para contenido
    const contentHeight = pageHeight - marginTop - marginBottom; // Alto disponible por página
    
    // Calcular dimensiones de la imagen escalada
    const imgWidth = contentWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    
    // Calcular cuántas páginas necesitamos
    const totalPages = Math.ceil(imgHeight / contentHeight);
    
    // Agregar cada página
    for (let i = 0; i < totalPages; i++) {
      if (i > 0) {
        pdf.addPage();
      }
      
      // Calcular qué parte de la imagen mostrar en esta página
      const sourceY = i * contentHeight * (canvas.width / imgWidth);
      const sourceHeight = Math.min(
        contentHeight * (canvas.width / imgWidth),
        canvas.height - sourceY
      );
      
      // Crear un canvas temporal para esta página
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = sourceHeight;
      const pageCtx = pageCanvas.getContext('2d');
      
      if (pageCtx) {
        // Dibujar la porción correspondiente de la imagen original
        pageCtx.drawImage(
          canvas,
          0, sourceY, canvas.width, sourceHeight,
          0, 0, canvas.width, sourceHeight
        );
        
        // Calcular altura de la imagen en esta página
        const pageImgHeight = (sourceHeight * imgWidth) / canvas.width;
        
        // Agregar la imagen a la página respetando los márgenes
        pdf.addImage(
          pageCanvas.toDataURL('image/jpeg', 0.95),
          'JPEG',
          marginLeft,
          marginTop,
          imgWidth,
          pageImgHeight
        );
      }
    }

    // Guardar PDF
    // Solo previsualizar (sin descarga automática)
    const pdfBlob = pdf.output('blob');
    const pdfUrl = URL.createObjectURL(pdfBlob);
    window.open(pdfUrl, '_blank');
    // NO descargar automáticamente - el usuario puede descargar desde la previsualización
    
    // Limpiar: remover el contenedor del DOM
    if (container.parentNode) {
      document.body.removeChild(container);
    }
    
    // Retornar el número de contrato usado
    return numeroContrato;
  } catch (error) {
    console.error('Error al generar PDF:', error);
    // Limpiar en caso de error
    if (container.parentNode) {
      document.body.removeChild(container);
    }
    throw error;
  }
}
