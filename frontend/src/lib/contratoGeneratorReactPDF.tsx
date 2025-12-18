// Generador de contratos usando React-PDF con texto justificado
import { Document, Page, Text, View, StyleSheet, Image as PDFImage } from '@react-pdf/renderer';
import { formatCurrency } from './utils';
import { format } from 'date-fns';
import { apiService } from '@/services/api';
import logoImage from '@/assets/logo.png';
import { numeroALetrasGuaranies } from './numberToWords';
import { logger } from './logger';

// Polyfill de Buffer para navegador (necesario para @react-pdf/renderer)
// @react-pdf/renderer usa Buffer internamente, pero no está disponible en navegadores
if (typeof window !== 'undefined' && typeof (window as any).Buffer === 'undefined') {
  try {
    // Intentar importar buffer dinámicamente
    import('buffer').then(({ Buffer }) => {
      (window as any).Buffer = Buffer;
      if (typeof global !== 'undefined') {
        (global as any).Buffer = Buffer;
      }
      if (typeof globalThis !== 'undefined') {
        (globalThis as any).Buffer = Buffer;
      }
      logger.debug('Polyfill de Buffer cargado exitosamente');
    }).catch((err) => {
      logger.warn('No se pudo cargar buffer, @react-pdf/renderer puede tener problemas', { error: err });
    });
  } catch (e) {
    logger.warn('Error al cargar polyfill de Buffer', { error: e });
  }
}

// Función para convertir imagen a base64 (necesario para React-PDF en Tauri)
// Retorna un data URL completo que React-PDF puede procesar sin Buffer
function getLogoBase64(): Promise<string> {
  logger.debug('Iniciando conversión de logo a base64');
  return new Promise((resolve, reject) => {
    try {
      // Usar window.Image() para evitar conflicto con el import de React-PDF
      const img = new window.Image();
      logger.debug('Imagen DOM creada, configurando propiedades');
      img.crossOrigin = "anonymous";
      
      // Timeout para evitar que se quede colgado
      const timeout = setTimeout(() => {
        logger.warn('Timeout al cargar imagen del logo, usando placeholder vacío');
        resolve(""); // Si falla, retornar string vacío
      }, 5000);
      
      img.onload = () => {
        clearTimeout(timeout);
        logger.debug('Imagen cargada, creando canvas', { width: img.width, height: img.height });
        try {
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            // Asegurar que el data URL esté completo (incluye el prefijo data:image/png;base64,)
            const base64 = canvas.toDataURL("image/png");
            logger.info('Logo convertido a base64 exitosamente', { 
              base64Length: base64.length,
              hasDataPrefix: base64.startsWith('data:image')
            });
            // React-PDF necesita el data URL completo, no solo el base64
            resolve(base64);
          } else {
            clearTimeout(timeout);
            logger.error('No se pudo crear contexto del canvas');
            reject(new Error("No se pudo crear contexto del canvas"));
          }
        } catch (error: any) {
          clearTimeout(timeout);
          logger.error('Error al procesar imagen en canvas', { error: error?.message });
          reject(error);
        }
      };
      
      img.onerror = (error) => {
        clearTimeout(timeout);
        logger.warn('Error al cargar imagen del logo, usando placeholder vacío', { error });
        resolve(""); // Si falla, retornar string vacío
      };
      
      logger.debug('Asignando src a imagen', { logoImage });
      img.src = logoImage;
    } catch (error: any) {
      logger.error('Error al crear imagen DOM', { error: error?.message });
      resolve("");
    }
  });
}

// Estilos para el documento
const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 11,
    fontFamily: 'Helvetica',
    lineHeight: 1.5,
    color: '#000',
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 15,
  },
  bold: {
    fontWeight: 'bold',
  },
  paragraph: {
    marginBottom: 10,
    // textAlign se aplicará dinámicamente según la configuración
  },
  paragraphJustify: {
    marginBottom: 10,
    textAlign: 'justify',
  },
  paragraphLeft: {
    marginBottom: 10,
    textAlign: 'left',
  },
  paragraphRight: {
    marginBottom: 10,
    textAlign: 'right',
  },
  paragraphCenter: {
    marginBottom: 10,
    textAlign: 'center',
  },
  clauseTitle: {
    fontWeight: 'bold',
    fontSize: 11,
    marginBottom: 5,
  },
  clauseContent: {
    marginBottom: 15,
    // textAlign se aplicará dinámicamente según la configuración
  },
  clauseContentJustify: {
    marginBottom: 15,
    textAlign: 'justify',
  },
  clauseContentLeft: {
    marginBottom: 15,
    textAlign: 'left',
  },
  clauseContentRight: {
    marginBottom: 15,
    textAlign: 'right',
  },
  clauseContentCenter: {
    marginBottom: 15,
    textAlign: 'center',
  },
  signatures: {
    marginTop: 50,
    paddingTop: 20,
    borderTop: '1pt solid #000',
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  signatureBox: {
    width: '30%',
    textAlign: 'center',
  },
  signatureLine: {
    borderTop: '1pt solid #000',
    marginTop: 50,
    paddingTop: 5,
  },
});

// Función para reemplazar variables en el texto
function reemplazarVariables(texto: string, datosVenta: any, numeroContrato: string = ""): string {
  const cliente = datosVenta.cliente || {};
  const lote = datosVenta.lote || {};
  const manzana = datosVenta.manzana || {};
  const fraccion = datosVenta.fraccion || {};
  const vendedor = datosVenta.vendedor || {};
  const venta = datosVenta.venta || datosVenta;
  
  // Determinar El/La según sexo (más robusto)
  const sexoCliente = String(cliente.sexo || "M").toUpperCase().trim();
  const esFemenino = sexoCliente === "F" || 
                     sexoCliente === "FEMENINO" || 
                     sexoCliente === "FEMALE" || 
                     sexoCliente === "FEM" ||
                     sexoCliente === "FEMENINA" ||
                     sexoCliente.includes("FEMENINO") ||
                     sexoCliente.includes("FEMALE");
  const articulo = esFemenino ? "La" : "El";
  const articuloMin = esFemenino ? "la" : "el";
  const comprador = esFemenino ? "LA COMPRADORA" : "EL COMPRADOR";
  const compradorMin = esFemenino ? "la compradora" : "el comprador";
  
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
    // IMPORTANTE: Reemplazar {COMPRADOR/COMPRADORA} ANTES de los reemplazos literales
    // para evitar que los reemplazos literales sobrescriban el valor correcto
    // Solo reemplazar variables con llaves, NO textos literales
    .replace(/\{COMPRADOR\/COMPRADORA\}/g, comprador)
    .replace(/\{comprador\/compradora\}/g, compradorMin)
    .replace(/\{EL_COMPRADOR\}/g, comprador)
    .replace(/\{LA_COMPRADORA\}/g, comprador)
    .replace(/\{el_comprador\}/g, compradorMin)
    .replace(/\{la_compradora\}/g, compradorMin)
    .replace(/\{EL\/LA COMPRADOR\(A\)\}/g, comprador)
    .replace(/\{el\/la comprador\(a\)\}/g, compradorMin)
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
    // Variables para números en letras - formato: solo el texto en letras (sin el monto numérico)
    .replace(/\{precio_letras\}/g, numeroALetrasGuaranies(precio))
    .replace(/\{enganche_letras\}/g, numeroALetrasGuaranies(enganche))
    .replace(/\{saldo_letras\}/g, numeroALetrasGuaranies(saldo))
    .replace(/\{cuota_letras\}/g, numeroALetrasGuaranies(montoCuota));
}

// Función para procesar HTML y extraer texto con información de alineación y formato
interface SegmentoTexto {
  texto: string;
  esNegrita: boolean;
  esItalica: boolean;
}

interface ProcesadoLinea {
  segmentos: SegmentoTexto[];
  alineacion: 'left' | 'right' | 'center' | 'justify';
  esTitulo?: boolean;
}

function procesarHTML(html: string, _datosVenta?: any): ProcesadoLinea[] {
  if (!html) return [];
  
  // Ya no se aplican reemplazos literales, solo variables con llaves
  
  // Si estamos en el navegador, usar DOM parsing
  if (typeof document !== 'undefined') {
    return procesarHTMLConDOM(html);
  }
  
  // Si no estamos en el navegador (por ejemplo, en SSR o React-PDF), usar regex
  return procesarHTMLConRegex(html);
}

function procesarHTMLConDOM(html: string): ProcesadoLinea[] {
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = html;
  
  const lineas: ProcesadoLinea[] = [];
  
  // Función para obtener la alineación de un elemento
  const obtenerAlineacion = (element: Element): 'left' | 'right' | 'center' | 'justify' => {
    // Verificar clases de Quill
    if (element.classList.contains('ql-align-justify')) return 'justify';
    if (element.classList.contains('ql-align-left')) return 'left';
    if (element.classList.contains('ql-align-right')) return 'right';
    if (element.classList.contains('ql-align-center')) return 'center';
    
    // Verificar estilos inline
    const style = element.getAttribute('style') || '';
    if (style.includes('text-align')) {
      const match = style.match(/text-align\s*:\s*([^;]+)/i);
      if (match && match[1]) {
        const align = match[1].trim().toLowerCase();
        if (['left', 'right', 'center', 'justify'].includes(align)) {
          return align as 'left' | 'right' | 'center' | 'justify';
        }
      }
    }
    
    // Verificar en elementos padre
    let parent = element.parentElement;
    while (parent && parent !== tempDiv) {
      if (parent.classList.contains('ql-align-justify')) return 'justify';
      if (parent.classList.contains('ql-align-left')) return 'left';
      if (parent.classList.contains('ql-align-right')) return 'right';
      if (parent.classList.contains('ql-align-center')) return 'center';
      parent = parent.parentElement;
    }
    
    // Por defecto, justificar (comportamiento anterior)
    return 'justify';
  };
  
  // Función eliminada: ya no se reemplazan textos literales, solo variables con llaves
  
  // Función para extraer texto de un elemento preservando formatos inline por segmentos
  const extraerTextoConFormatos = (element: HTMLElement, alineacion: 'left' | 'right' | 'center' | 'justify', formatoPadre: { esNegrita: boolean; esItalica: boolean; esTitulo: boolean }): ProcesadoLinea => {
    const segmentos: SegmentoTexto[] = [];
    let esTitulo = formatoPadre.esTitulo;
    
    // Recorrer todos los nodos y extraer texto con formatos por segmentos
    const procesarNodo = (node: Node, formatoActual: { esNegrita: boolean; esItalica: boolean }) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const texto = node.textContent || '';
        // Ya no se aplican reemplazos literales, solo variables con llaves
        if (texto.trim()) {
          segmentos.push({
            texto: texto,
            esNegrita: formatoActual.esNegrita,
            esItalica: formatoActual.esItalica
          });
        }
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as HTMLElement;
        const tagName = el.tagName.toLowerCase();
        const formatoEl = tieneFormato(el);
        
        // Determinar formato para este elemento y sus hijos
        const nuevoFormato = {
          esNegrita: formatoActual.esNegrita || formatoEl.esNegrita,
          esItalica: formatoActual.esItalica || formatoEl.esItalica
        };
        
        if (formatoEl.esTitulo) esTitulo = true;
        
        // Procesar hijos con el formato combinado
        Array.from(el.childNodes).forEach(child => {
          procesarNodo(child, nuevoFormato);
        });
      }
    };
    
    Array.from(element.childNodes).forEach(node => {
      procesarNodo(node, { esNegrita: formatoPadre.esNegrita, esItalica: formatoPadre.esItalica });
    });
    
    // Combinar segmentos adyacentes con el mismo formato
    const segmentosCombinados: SegmentoTexto[] = [];
    let segmentoActual: SegmentoTexto | null = null;
    
    segmentos.forEach(seg => {
      if (segmentoActual && 
          segmentoActual.esNegrita === seg.esNegrita && 
          segmentoActual.esItalica === seg.esItalica) {
        segmentoActual.texto += seg.texto;
      } else {
        if (segmentoActual) segmentosCombinados.push(segmentoActual);
        segmentoActual = { ...seg };
      }
    });
    if (segmentoActual) segmentosCombinados.push(segmentoActual);
    
    const textoCompleto = segmentosCombinados.map(s => s.texto).join('').trim();
    const esTituloFinal = esTitulo || (textoCompleto.length < 100 && /^[A-Z]/.test(textoCompleto));
    
    return {
      segmentos: segmentosCombinados,
      alineacion,
      esTitulo: esTituloFinal
    };
  };
  
  // Función para detectar si un elemento tiene formato especial
  const tieneFormato = (element: HTMLElement): { esNegrita: boolean; esItalica: boolean; esTitulo: boolean } => {
    const tagName = element.tagName.toLowerCase();
    const style = element.getAttribute('style') || '';
    const classList = element.classList;
    
    const esNegrita = 
      tagName === 'strong' || 
      tagName === 'b' || 
      style.includes('font-weight: bold') || 
      style.includes('font-weight:bold') ||
      style.includes('font-weight: 700') ||
      classList.contains('ql-bold');
    
    const esItalica = 
      tagName === 'em' || 
      tagName === 'i' || 
      style.includes('font-style: italic') ||
      classList.contains('ql-italic');
    
    const esTitulo = 
      ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tagName) ||
      style.includes('font-weight: bold') ||
      (style.includes('font-size') && parseFloat(style.match(/font-size:\s*(\d+)/i)?.[1] || '0') > 11);
    
    return { esNegrita, esItalica, esTitulo };
  };
  
  // Procesar párrafos y elementos de bloque
  const procesarElemento = (element: Element | Text, alineacionPadre: 'left' | 'right' | 'center' | 'justify' = 'justify', formatoPadre: { esNegrita: boolean; esItalica: boolean; esTitulo: boolean } = { esNegrita: false, esItalica: false, esTitulo: false }) => {
    // Verificar si es un nodo de texto usando nodeType (más seguro que instanceof)
    const nodeType = (element as any).nodeType;
    if (nodeType === Node.TEXT_NODE || nodeType === 3) {
      const texto = (element as any).textContent?.trim() || '';
      // Ya no se aplican reemplazos literales, solo variables con llaves
      if (texto) {
        lineas.push({
          segmentos: [{
            texto,
            esNegrita: formatoPadre.esNegrita,
            esItalica: formatoPadre.esItalica
          }],
          alineacion: alineacionPadre,
          esTitulo: formatoPadre.esTitulo
        });
      }
      return;
    }
    
    // Verificar si es un elemento usando nodeType
    if (nodeType !== Node.ELEMENT_NODE && nodeType !== 1) return;
    
    const htmlElement = element as HTMLElement;
    const tagName = htmlElement.tagName.toLowerCase();
    
    // Determinar alineación
    const alineacion = obtenerAlineacion(htmlElement) || alineacionPadre;
    
    // Determinar formato
    const formatoElemento = tieneFormato(htmlElement);
    const formatoCombinado = {
      esNegrita: formatoPadre.esNegrita || formatoElemento.esNegrita,
      esItalica: formatoPadre.esItalica || formatoElemento.esItalica,
      esTitulo: formatoPadre.esTitulo || formatoElemento.esTitulo
    };
    
    // Si es un párrafo o div, procesar contenido completo
    if (tagName === 'p' || tagName === 'div') {
      // Extraer todo el texto del párrafo, preservando formatos inline
      const textoCompleto = extraerTextoConFormatos(htmlElement, alineacion, formatoCombinado);
      if (textoCompleto.segmentos.length > 0) {
        lineas.push(textoCompleto);
      }
    } else if (tagName === 'br') {
      // Los <br> ya están manejados por el split('\n')
    } else {
      // Para otros elementos (strong, em, span, etc.), procesar su contenido
      Array.from(htmlElement.childNodes).forEach(child => {
        procesarElemento(child as Element, alineacion, formatoCombinado);
      });
    }
  };
  
  // Procesar todos los nodos
  Array.from(tempDiv.childNodes).forEach(node => {
    procesarElemento(node as Element);
  });
  
  // Si no se encontraron líneas, procesar como texto plano
  if (lineas.length === 0) {
    const texto = tempDiv.textContent || '';
    // Ya no se aplican reemplazos literales, solo variables con llaves
    if (texto.trim()) {
      // Dividir por saltos de línea
      texto.split('\n').forEach(line => {
        const trimmed = line.trim();
        if (trimmed) {
          lineas.push({
            segmentos: [{
              texto: trimmed,
              esNegrita: false,
              esItalica: false
            }],
            alineacion: 'justify',
            esTitulo: trimmed.length < 100 && /^[A-Z]/.test(trimmed)
          });
        }
      });
    }
  }
  
  return lineas;
}

function procesarHTMLConRegex(html: string): ProcesadoLinea[] {
  const lineas: ProcesadoLinea[] = [];
  
  // Remover tags HTML pero preservar información de alineación y formato
  // Buscar párrafos y divs con clases o estilos de alineación
  const regexParrafo = /<(p|div|h[1-6])[^>]*>(.*?)<\/\1>/gis;
  const regexAlineacion = /(?:class=["'][^"']*ql-align-(justify|left|right|center)[^"']*["']|style=["'][^"']*text-align\s*:\s*(justify|left|right|center)[^"']*["'])/i;
  const regexNegrita = /<(strong|b)[^>]*>|style=["'][^"']*font-weight\s*:\s*(bold|700)[^"']*["']|class=["'][^"']*ql-bold[^"']*["']/i;
  const regexItalica = /<(em|i)[^>]*>|style=["'][^"']*font-style\s*:\s*italic[^"']*["']|class=["'][^"']*ql-italic[^"']*["']/i;
  const regexTitulo = /<h[1-6][^>]*>|style=["'][^"']*font-weight\s*:\s*(bold|700)[^"']*["']/i;
  
  let match;
  while ((match = regexParrafo.exec(html)) !== null) {
    const contenido = match[2];
    const tagCompleto = match[0];
    const tagName = match[1].toLowerCase();
    
    // Extraer alineación
    let alineacion: 'left' | 'right' | 'center' | 'justify' = 'justify';
    const alignMatch = regexAlineacion.exec(tagCompleto);
    if (alignMatch) {
      const alignValue = (alignMatch[1] || alignMatch[2] || '').toLowerCase();
      if (['left', 'right', 'center', 'justify'].includes(alignValue)) {
        alineacion = alignValue as 'left' | 'right' | 'center' | 'justify';
      }
    }
    
    // Detectar formatos
    const esNegrita = regexNegrita.test(tagCompleto) || regexNegrita.test(contenido);
    const esItalica = regexItalica.test(tagCompleto) || regexItalica.test(contenido);
    const esTitulo = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tagName) || regexTitulo.test(tagCompleto);
    
    // Limpiar el contenido de tags HTML pero preservar información de formato
    let textoLimpio = contenido;
    // Reemplazar tags de formato con marcadores temporales
    textoLimpio = textoLimpio.replace(/<(strong|b)[^>]*>/gi, '**BOLD_START**');
    textoLimpio = textoLimpio.replace(/<\/(strong|b)>/gi, '**BOLD_END**');
    textoLimpio = textoLimpio.replace(/<(em|i)[^>]*>/gi, '*ITALIC_START*');
    textoLimpio = textoLimpio.replace(/<\/(em|i)>/gi, '*ITALIC_END*');
    // Remover otros tags
    textoLimpio = textoLimpio.replace(/<[^>]*>/g, '');
    // Limpiar entidades HTML
    textoLimpio = textoLimpio
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .trim();
    
    if (textoLimpio) {
      // Dividir por saltos de línea
      textoLimpio.split('\n').forEach(line => {
        const trimmed = line.trim();
        if (trimmed) {
          // Detectar si tiene formato en la línea
          const tieneNegrita = esNegrita || trimmed.includes('**BOLD_START**');
          const tieneItalica = esItalica || trimmed.includes('*ITALIC_START*');
          const esTituloLinea = esTitulo || (trimmed.length < 100 && /^[A-Z]/.test(trimmed));
          
          // Limpiar marcadores temporales
          const textoFinal = trimmed
            .replace(/\*\*BOLD_START\*\*/g, '')
            .replace(/\*\*BOLD_END\*\*/g, '')
            .replace(/\*ITALIC_START\*/g, '')
            .replace(/\*ITALIC_END\*/g, '');
          
          // Ya no se aplican reemplazos literales, solo variables con llaves
          
          lineas.push({
            segmentos: [{
              texto: textoFinal,
              esNegrita: tieneNegrita,
              esItalica: tieneItalica
            }],
            alineacion,
            esTitulo: esTituloLinea
          });
        }
      });
    }
  }
  
  // Si no se encontraron párrafos, procesar como texto plano
  if (lineas.length === 0) {
    let textoLimpio = html;
    // Remover todos los tags
    textoLimpio = textoLimpio.replace(/<[^>]*>/g, '');
    // Limpiar entidades HTML
    textoLimpio = textoLimpio
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .trim();
    
    // Ya no se aplican reemplazos literales, solo variables con llaves
    
    if (textoLimpio) {
      textoLimpio.split('\n').forEach(line => {
        const trimmed = line.trim();
        if (trimmed) {
          lineas.push({
            segmentos: [{
              texto: trimmed,
              esNegrita: false,
              esItalica: false
            }],
            alineacion: 'justify',
            esTitulo: trimmed.length < 100 && /^[A-Z]/.test(trimmed)
          });
        }
      });
    }
  }
  
  return lineas;
}

// Componente React-PDF para el contrato
const ContratoDocument = ({ datosVenta, contratoConfig, numeroContrato, tamañoLogo = { ancho: 80, alto: 80 }, logoBase64 }: any) => {
  // Crear estilo dinámico para el logo basado en el tamaño configurado
  const ancho = typeof tamañoLogo === 'object' ? (tamañoLogo.ancho || 80) : tamañoLogo;
  const alto = typeof tamañoLogo === 'object' ? (tamañoLogo.alto || 80) : tamañoLogo;
  const logoStyle = {
    width: ancho,
    height: alto,
    marginBottom: 20,
  };

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Logo */}
        {logoBase64 && (
          <View>
            <PDFImage src={logoBase64} style={logoStyle} />
          </View>
        )}

        {/* Parte General */}
        {contratoConfig.parteGeneral && (
          <View>
            {procesarHTML(reemplazarVariables(contratoConfig.parteGeneral, datosVenta, numeroContrato))
              .map((linea, index) => {
                // Determinar estilo según alineación
                let estiloParrafo: any = styles.paragraph;
                if (linea.alineacion === 'justify') {
                  estiloParrafo = styles.paragraphJustify;
                } else if (linea.alineacion === 'left') {
                  estiloParrafo = styles.paragraphLeft as any;
                } else if (linea.alineacion === 'right') {
                  estiloParrafo = styles.paragraphRight as any;
                } else if (linea.alineacion === 'center') {
                  estiloParrafo = styles.paragraphCenter as any;
                }
                
                return (
                  <Text key={index} style={[estiloParrafo, linea.esTitulo && styles.bold]}>
                    {linea.segmentos.map((segmento, segIdx) => (
                      <Text 
                        key={segIdx}
                        style={[
                          segmento.esNegrita && styles.bold,
                          segmento.esItalica && { fontStyle: 'italic' as const }
                        ].filter(Boolean)}
                      >
                        {segmento.texto}
                      </Text>
                    ))}
                  </Text>
                );
              })}
          </View>
        )}

        {/* Cláusulas */}
        {contratoConfig.clausulas && contratoConfig.clausulas.map((clausula: any, index: number) => {
          const tituloProcesado = reemplazarVariables(clausula.titulo || "", datosVenta, numeroContrato);
          const lineasContenido = procesarHTML(reemplazarVariables(clausula.contenido || "", datosVenta, numeroContrato), datosVenta);
          
          // Si hay contenido, combinar título y primera línea en una sola línea
          if (lineasContenido.length > 0) {
            const primeraLinea = lineasContenido[0];
            const restoLineas = lineasContenido.slice(1);
            
            // Determinar estilo según alineación de la primera línea
            let estiloContenido: any = styles.clauseContentJustify;
            if (primeraLinea.alineacion === 'left') {
              estiloContenido = styles.clauseContentLeft as any;
            } else if (primeraLinea.alineacion === 'right') {
              estiloContenido = styles.clauseContentRight as any;
            } else if (primeraLinea.alineacion === 'center') {
              estiloContenido = styles.clauseContentCenter as any;
            }
            
            return (
              <View key={index} style={{ marginBottom: 15 }}>
                {/* Título y primera línea en la misma línea */}
                <Text style={estiloContenido}>
                  <Text style={styles.clauseTitle}>
                    {tituloProcesado}
                  </Text>
                  {' '}
                  {primeraLinea.segmentos.map((segmento, segIdx) => (
                    <Text 
                      key={segIdx}
                      style={[
                        segmento.esNegrita && styles.bold,
                        segmento.esItalica && { fontStyle: 'italic' as const }
                      ].filter(Boolean)}
                    >
                      {segmento.texto}
                    </Text>
                  ))}
                </Text>
                
                {/* Resto de líneas */}
                {restoLineas.map((linea, idx) => {
                  let estiloLinea: any = styles.clauseContentJustify;
                  if (linea.alineacion === 'left') {
                    estiloLinea = styles.clauseContentLeft;
                  } else if (linea.alineacion === 'right') {
                    estiloLinea = styles.clauseContentRight;
                  } else if (linea.alineacion === 'center') {
                    estiloLinea = styles.clauseContentCenter;
                  }
                  
                  return (
                    <Text key={idx} style={estiloLinea}>
                      {linea.segmentos.map((segmento, segIdx) => (
                        <Text 
                          key={segIdx}
                          style={[
                            segmento.esNegrita && styles.bold,
                            segmento.esItalica && { fontStyle: 'italic' as const }
                          ].filter(Boolean)}
                        >
                          {segmento.texto}
                        </Text>
                      ))}
                    </Text>
                  );
                })}
              </View>
            );
          } else {
            // Si no hay contenido procesado, mostrar título y contenido simple
            const contenidoSimple = reemplazarVariables(clausula.contenido || "", datosVenta, numeroContrato)
              .replace(/<[^>]*>/g, '')
              .replace(/&nbsp;/g, ' ')
              .trim();
            
            return (
              <View key={index} style={{ marginBottom: 15 }}>
                <Text style={styles.clauseContentJustify}>
                  <Text style={styles.clauseTitle}>
                    {tituloProcesado}
                  </Text>
                  {' '}
                  {contenidoSimple}
                </Text>
              </View>
            );
          }
        })}

        {/* Parte Final */}
        {contratoConfig.parteFinal && (
          <View style={{ marginTop: 30 }}>
            {procesarHTML(reemplazarVariables(contratoConfig.parteFinal, datosVenta, numeroContrato), datosVenta)
              .map((linea, index) => {
                // Determinar estilo según alineación
                let estiloParrafo: any = styles.paragraphJustify;
                if (linea.alineacion === 'left') {
                  estiloParrafo = styles.paragraphLeft as any;
                } else if (linea.alineacion === 'right') {
                  estiloParrafo = styles.paragraphRight as any;
                } else if (linea.alineacion === 'center') {
                  estiloParrafo = styles.paragraphCenter as any;
                }
                
                return (
                  <Text key={index} style={[estiloParrafo, linea.esTitulo && styles.bold]}>
                    {linea.segmentos.map((segmento, segIdx) => (
                      <Text 
                        key={segIdx}
                        style={[
                          segmento.esNegrita && styles.bold,
                          segmento.esItalica && { fontStyle: 'italic' as const }
                        ].filter(Boolean)}
                      >
                        {segmento.texto}
                      </Text>
                    ))}
                  </Text>
                );
              })}
          </View>
        )}

        {/* Firmas */}
        <View style={styles.signatures}>
          <View style={styles.signatureBox}>
            <Text style={styles.signatureLine}>Vendedor</Text>
          </View>
          <View style={styles.signatureBox}>
            <Text style={styles.signatureLine}>Administradora</Text>
          </View>
          <View style={styles.signatureBox}>
            <Text style={styles.signatureLine}>
              {(() => {
                if (!datosVenta.cliente?.sexo) return "Comprador/a";
                const sexo = String(datosVenta.cliente.sexo).toUpperCase().trim();
                const esFemenino = sexo === "F" || 
                                  sexo === "FEMENINO" || 
                                  sexo === "FEMALE" || 
                                  sexo === "FEM" ||
                                  sexo === "FEMENINA" ||
                                  sexo.includes("FEMENINO") ||
                                  sexo.includes("FEMALE");
                return esFemenino ? "Compradora" : "Comprador";
              })()}
            </Text>
          </View>
        </View>
      </Page>
    </Document>
  );
};

// Función para detectar si estamos en Tauri
async function detectTauri(): Promise<boolean> {
  logger.debug('Detectando entorno Tauri');
  try {
    if (typeof window === 'undefined') {
      logger.debug('window no está definido, no es Tauri');
      return false;
    }

    // Verificar hostname y protocolo (más confiable para Tauri 2.0)
    if (window.location.hostname === 'tauri.localhost' ||
      window.location.protocol === 'tauri:') {
      logger.debug('Tauri detectado mediante hostname/protocolo', {
        hostname: window.location.hostname,
        protocol: window.location.protocol
      });
      return true;
    }

    // Verificar __TAURI__ (común en versiones antiguas)
    if ((window as any).__TAURI__) {
      logger.debug('Tauri detectado mediante __TAURI__');
      return true;
    }

    // Verificar __TAURI_METADATA__ (Tauri 2.0+)
    if ((window as any).__TAURI_METADATA__) {
      logger.debug('Tauri detectado mediante __TAURI_METADATA__');
      return true;
    }

    // Verificar user agent
    if (navigator.userAgent.includes('Tauri')) {
      logger.debug('Tauri detectado mediante userAgent');
      return true;
    }

    // Intentar importar una API de Tauri para verificar (más confiable)
    try {
      await import('@tauri-apps/api/core');
      logger.debug('Tauri detectado mediante importación exitosa de APIs');
      return true;
    } catch (e) {
      logger.debug('No se pudo importar APIs de Tauri, asumiendo navegador');
      return false;
    }
  } catch (error: any) {
    logger.error('Error al detectar Tauri', { error: error?.message });
    return false;
  }
}

// Función principal para generar el contrato
export async function generarContratoPersonalizadoReactPDF(
  datosVenta: any,
  tipoContrato: "contado" | "credito" = "credito"
) {
  logger.info('Iniciando generación de contrato PDF', { 
    tipoContrato,
    numeroVenta: datosVenta.numeroVenta || datosVenta.numero_venta,
    numeroContrato: datosVenta.numeroContrato || datosVenta.numero_contrato
  });

  // Obtener configuración de contratos
  let contratoConfig: any = null;
  let tamañoLogo: { ancho: number; alto: number } = { ancho: 80, alto: 80 }; // Valor por defecto
  try {
    logger.debug('Obteniendo configuración del sistema');
    const config = await apiService.getConfiguracionSistema();
    const configData = (config as { data?: Record<string, unknown> })?.data || config || {};
    const contratos = ((configData as any).contratos as { contado?: any; credito?: any }) || {};
    contratoConfig = contratos[tipoContrato];
    // Obtener tamaño del logo desde la configuración
    const tamañoLogoConfig = (configData as any).tamaño_logo;
    if (tamañoLogoConfig) {
      // Si es un string, intentar parsearlo
      if (typeof tamañoLogoConfig === 'string') {
        try {
          // Primero intentar parsear como JSON válido
          let parsed;
          try {
            parsed = JSON.parse(tamañoLogoConfig);
          } catch (e1) {
            // Si falla, puede ser un string de diccionario Python, extraer valores con regex
            const anchoMatch = tamañoLogoConfig.match(/'ancho':\s*(\d+)/);
            const altoMatch = tamañoLogoConfig.match(/'alto':\s*(\d+)/);
            
            if (anchoMatch && altoMatch) {
              parsed = {
                ancho: parseInt(anchoMatch[1], 10),
                alto: parseInt(altoMatch[1], 10)
              };
            } else {
              // Intentar convertir formato Python a JSON
              let jsonString = tamañoLogoConfig.trim();
              if (jsonString.startsWith('{') && jsonString.endsWith('}')) {
                jsonString = jsonString
                  .replace(/'/g, '"')
                  .replace(/True/g, 'true')
                  .replace(/False/g, 'false')
                  .replace(/None/g, 'null');
                parsed = JSON.parse(jsonString);
              } else {
                throw new Error('Formato no reconocido');
              }
            }
          }
          
          if (parsed && typeof parsed === 'object' && parsed.ancho !== undefined && parsed.alto !== undefined) {
            tamañoLogo = { ancho: Number(parsed.ancho), alto: Number(parsed.alto) };
          }
        } catch (e) {
          // Error al parsear tamaño_logo, usar valores por defecto
        }
      } else if (typeof tamañoLogoConfig === 'object' && tamañoLogoConfig !== null) {
        // Si ya es un objeto, usar directamente
        if (tamañoLogoConfig.ancho && tamañoLogoConfig.alto) {
          tamañoLogo = { ancho: Number(tamañoLogoConfig.ancho), alto: Number(tamañoLogoConfig.alto) };
        }
      } else if (typeof tamañoLogoConfig === 'number') {
        // Compatibilidad con versiones anteriores que usaban un solo valor
        tamañoLogo = { ancho: tamañoLogoConfig, alto: tamañoLogoConfig };
      }
    }
  } catch (error: any) {
    logger.warn('Error al obtener configuración de contratos, usando valores por defecto', { 
      error: error?.message 
    });
  }

  // Si no hay contrato personalizado, usar contrato por defecto
  if (!contratoConfig || !contratoConfig.parteGeneral) {
    logger.debug('No hay contrato personalizado, cargando contrato por defecto');
    const { CONTRATO_DEFAULT_CREDITO, CONTRATO_DEFAULT_CONTADO } = await import("./contratoDefault");
    contratoConfig = tipoContrato === "contado" ? CONTRATO_DEFAULT_CONTADO : CONTRATO_DEFAULT_CREDITO;
    logger.debug('Contrato por defecto cargado');
  } else {
    logger.debug('Usando contrato personalizado desde configuración');
  }

  // Obtener número de contrato
  const numeroContrato = datosVenta.numeroContrato || datosVenta.numero_contrato || datosVenta.numeroVenta || "N/A";
  logger.debug('Número de contrato determinado', { numeroContrato });

  // Convertir logo a base64 antes de renderizar (necesario para evitar problemas con Buffer)
  logger.debug('Convirtiendo logo a base64');
  const logoBase64 = await getLogoBase64();

  // Renderizar el documento usando React-PDF
  logger.debug('Importando React y React-PDF');
  const React = await import('react');
  const { pdf } = await import('@react-pdf/renderer');
  
  logger.debug('Creando componente React-PDF');
  const ContratoDoc = React.createElement(ContratoDocument, {
    datosVenta,
    contratoConfig,
    numeroContrato,
    tamañoLogo,
    logoBase64
  });
  
  logger.debug('Generando blob del PDF');
  const blob = await pdf(ContratoDoc).toBlob();
  logger.info('PDF generado exitosamente', { blobSize: blob.size });
  
  // Detectar si estamos en Tauri
  const isTauri = await detectTauri();
  logger.debug('Entorno detectado', { isTauri });
  
  if (isTauri) {
    // En Tauri, crear una ventana de previsualización con el PDF
    logger.debug('Creando ventana de previsualización en Tauri');
    try {
      const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
      logger.debug('WebviewWindow importado correctamente');

      // Convertir blob a base64 usando FileReader (más eficiente y evita stack overflow)
      logger.debug('Convirtiendo blob a base64');
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            // Remover el prefijo "data:application/pdf;base64,"
            const base64String = reader.result.split(',')[1] || reader.result;
            logger.debug('Blob convertido a base64', { base64Length: base64String.length });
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
        reader.readAsDataURL(blob);
      });
      
      const pdfDataUrl = `data:application/pdf;base64,${base64}`;
      logger.debug('PDF data URL creado');

      // Crear HTML para la previsualización del PDF (sin botones personalizados)
      const filename = `Contrato_${numeroContrato}.pdf`;
      const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Previsualización: ${filename}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      height: 100vh;
      background: #525252;
      overflow: hidden;
    }
    iframe {
      border: none;
      width: 100%;
      height: 100%;
      display: block;
    }
  </style>
</head>
<body>
  <iframe src="${pdfDataUrl}" width="100%" height="100%"></iframe>
</body>
</html>`;

      // Convertir HTML a data URL
      const htmlDataUrl = 'data:text/html;charset=utf-8,' + encodeURIComponent(htmlContent);

      // Crear ventana desde data URL
      const windowId = `contrato-preview-${Date.now()}`;
      logger.debug('Creando WebviewWindow', { 
        windowId, 
        htmlDataUrlLength: htmlDataUrl.length,
        pdfBlobSize: blob.size,
        base64Length: base64.length
      });
      
      // Verificar si el data URL es demasiado grande (límite aproximado de 2MB para data URLs)
      if (htmlDataUrl.length > 2 * 1024 * 1024) {
        logger.warn('Data URL muy grande, usando método alternativo', { 
          size: htmlDataUrl.length,
          windowId 
        });
        // Si es muy grande, usar el método de blob URL en su lugar
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        logger.info('PDF abierto en navegador (data URL muy grande)', { windowId });
        return;
      }
      
      let webview: any;
      try {
        webview = new WebviewWindow(windowId, {
          url: htmlDataUrl,
          title: `Contrato ${numeroContrato}`,
          width: 1000,
          height: 700,
          center: true,
          resizable: true,
          minimizable: true,
          maximizable: true,
          closable: true,
          decorations: true,
          transparent: false,
          alwaysOnTop: false,
        });

        logger.debug('WebviewWindow creado, estableciendo foco');
        
        // Limpiar recursos cuando se cierra la ventana
        webview.once('tauri://close-requested', () => {
          logger.debug('Ventana de contrato cerrada, limpiando recursos', { windowId });
          // Los recursos se limpiarán automáticamente cuando la ventana se cierre
        });

        // Escuchar errores de la ventana
        webview.once('tauri://error', (error: any) => {
          logger.error('Error en ventana de contrato', { windowId, error: error?.toString() || error });
        });
        
        // Esperar un poco antes de establecer el foco para asegurar que la ventana esté lista
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Intentar establecer el foco, pero no fallar si no se puede
        try {
          await webview.setFocus();
          logger.info('Ventana de previsualización de contrato abierta exitosamente', { windowId });
        } catch (focusError: any) {
          logger.warn('No se pudo establecer foco en la ventana, pero la ventana se creó', { 
            windowId, 
            error: focusError?.message || focusError?.toString() || focusError 
          });
          // No lanzar error, la ventana se creó correctamente
        }
      } catch (webviewError: any) {
        // Si hay un error al crear la ventana, lanzarlo para que se capture en el catch externo
        logger.error('Error al crear WebviewWindow', { 
          windowId,
          error: webviewError?.message || webviewError?.toString() || String(webviewError),
          stack: webviewError?.stack,
          errorType: webviewError?.constructor?.name
        });
        throw webviewError;
      }
    } catch (error: any) {
      // Capturar el error de forma más robusta
      const errorMessage = error?.message || error?.toString() || String(error) || 'Error desconocido';
      const errorStack = error?.stack || 'No hay stack trace disponible';
      const errorType = error?.constructor?.name || typeof error;
      
      logger.error('Error al crear ventana de Tauri', { 
        error: errorMessage,
        stack: errorStack,
        errorType,
        errorObject: error
      });
      
      // Fallback: intentar abrir en el navegador
      logger.warn('Intentando fallback: abrir en navegador');
      try {
        const url = URL.createObjectURL(blob);
        const newWindow = window.open(url, '_blank');
        if (newWindow) {
          logger.info('PDF abierto en navegador (fallback)');
          // Limpiar URL después de un tiempo
          setTimeout(() => {
            URL.revokeObjectURL(url);
          }, 1000);
        } else {
          logger.error('No se pudo abrir ventana nueva (posible bloqueador de popups)');
          throw new Error('No se pudo abrir el PDF. Por favor, verifica que los popups no estén bloqueados.');
        }
      } catch (fallbackError: any) {
        logger.error('Error en fallback de navegador', { 
          error: fallbackError?.message || fallbackError?.toString() || String(fallbackError),
          stack: fallbackError?.stack
        });
        throw new Error(`Error al abrir PDF: ${errorMessage}`);
      }
    }
  } else {
    // En el navegador, usar window.open como antes
    logger.debug('Abriendo PDF en navegador');
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    logger.info('PDF abierto en navegador exitosamente');
  }
}

