// Generador de contratos usando React-PDF con texto justificado
import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';
import { formatCurrency } from './utils';
import { format } from 'date-fns';
import { apiService } from '@/services/api';
import logoImage from '@/assets/logo.png';
import { numeroALetrasGuaranies } from './numberToWords';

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
    width: '45%',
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
  const esFemenino = sexoCliente === "F" || sexoCliente === "FEMENINO" || sexoCliente === "FEMALE" || sexoCliente === "FEM";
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
    .replace(/\{EL_COMPRADOR\}/g, comprador)
    .replace(/\{LA_COMPRADORA\}/g, comprador)
    .replace(/\{el_comprador\}/g, compradorMin)
    .replace(/\{la_compradora\}/g, compradorMin)
    .replace(/\{EL\/LA COMPRADOR\(A\)\}/g, comprador)
    .replace(/\{el\/la comprador\(a\)\}/g, compradorMin)
    // Reemplazar textos literales que aparecen en los contratos (solo EL COMPRADOR / LA COMPRADORA)
    // No reemplazar AL COMPRADOR / A LA COMPRADORA - esos deben venir del formulario personalizado
    .replace(/\bEL COMPRADOR\b/g, comprador)
    .replace(/\bLA COMPRADORA\b/g, comprador)
    .replace(/\bel comprador\b/g, compradorMin)
    .replace(/\bla compradora\b/g, compradorMin)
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
    // Variables para números en letras - formato: (Gs. X) Texto (sin duplicar el monto)
    .replace(/\{precio_letras\}/g, `(${formatCurrency(precio)}) ${numeroALetrasGuaranies(precio)}`)
    .replace(/\{enganche_letras\}/g, `(${formatCurrency(enganche)}) ${numeroALetrasGuaranies(enganche)}`)
    .replace(/\{saldo_letras\}/g, `(${formatCurrency(saldo)}) ${numeroALetrasGuaranies(saldo)}`)
    .replace(/\{cuota_letras\}/g, `(${formatCurrency(montoCuota)}) ${numeroALetrasGuaranies(montoCuota)}`);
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

function procesarHTML(html: string, datosVenta?: any): ProcesadoLinea[] {
  if (!html) return [];
  
  // Determinar si es femenino para aplicar reemplazos
  let esFemenino = false;
  if (datosVenta?.cliente) {
    const sexoCliente = String(datosVenta.cliente.sexo || "M").toUpperCase().trim();
    esFemenino = sexoCliente === "F" || sexoCliente === "FEMENINO" || sexoCliente === "FEMALE" || sexoCliente === "FEM";
  }
  
  // Si estamos en el navegador, usar DOM parsing
  if (typeof document !== 'undefined') {
    return procesarHTMLConDOM(html, esFemenino, datosVenta);
  }
  
  // Si no estamos en el navegador (por ejemplo, en SSR o React-PDF), usar regex
  return procesarHTMLConRegex(html, esFemenino);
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
  
  // Función para aplicar reemplazos de comprador/compradora al texto
  const aplicarReemplazosComprador = (texto: string, esFemenino: boolean): string => {
    const comprador = esFemenino ? "LA COMPRADORA" : "EL COMPRADOR";
    const compradorMin = esFemenino ? "la compradora" : "el comprador";
    
    return texto
      .replace(/\bEL COMPRADOR\b/g, comprador)
      .replace(/\bLA COMPRADORA\b/g, comprador)
      .replace(/\bel comprador\b/g, compradorMin)
      .replace(/\bla compradora\b/g, compradorMin);
  };
  
  // Función para extraer texto de un elemento preservando formatos inline por segmentos
  const extraerTextoConFormatos = (element: HTMLElement, alineacion: 'left' | 'right' | 'center' | 'justify', formatoPadre: { esNegrita: boolean; esItalica: boolean; esTitulo: boolean }, esFemenino: boolean): ProcesadoLinea => {
    const segmentos: SegmentoTexto[] = [];
    let esTitulo = formatoPadre.esTitulo;
    
    // Recorrer todos los nodos y extraer texto con formatos por segmentos
    const procesarNodo = (node: Node, formatoActual: { esNegrita: boolean; esItalica: boolean }) => {
      if (node.nodeType === Node.TEXT_NODE) {
        let texto = node.textContent || '';
        // Aplicar reemplazos de comprador/compradora al texto
        texto = aplicarReemplazosComprador(texto, esFemenino);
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
    if (element.nodeType === Node.TEXT_NODE) {
      const texto = element.textContent?.trim() || '';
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
    
    if (element.nodeType !== Node.ELEMENT_NODE) return;
    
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
const ContratoDocument = ({ datosVenta, contratoConfig, numeroContrato }: any) => {

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Logo */}
        <View>
          <Image src={logoImage} style={styles.logo} />
        </View>

        {/* Parte General */}
        {contratoConfig.parteGeneral && (
          <View>
            {procesarHTML(reemplazarVariables(contratoConfig.parteGeneral, datosVenta, numeroContrato))
              .map((linea, index) => {
                // Determinar estilo según alineación
                let estiloParrafo = styles.paragraph;
                if (linea.alineacion === 'justify') {
                  estiloParrafo = styles.paragraphJustify;
                } else if (linea.alineacion === 'left') {
                  estiloParrafo = styles.paragraphLeft;
                } else if (linea.alineacion === 'right') {
                  estiloParrafo = styles.paragraphRight;
                } else if (linea.alineacion === 'center') {
                  estiloParrafo = styles.paragraphCenter;
                }
                
                return (
                  <Text key={index} style={[estiloParrafo, linea.esTitulo && styles.bold]}>
                    {linea.segmentos.map((segmento, segIdx) => (
                      <Text 
                        key={segIdx}
                        style={[
                          segmento.esNegrita && styles.bold,
                          segmento.esItalica && { fontStyle: 'italic' }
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
          const lineasContenido = procesarHTML(reemplazarVariables(clausula.contenido || "", datosVenta, numeroContrato));
          
          // Si hay contenido, combinar título y primera línea en una sola línea
          if (lineasContenido.length > 0) {
            const primeraLinea = lineasContenido[0];
            const restoLineas = lineasContenido.slice(1);
            
            // Determinar estilo según alineación de la primera línea
            let estiloContenido = styles.clauseContentJustify;
            if (primeraLinea.alineacion === 'left') {
              estiloContenido = styles.clauseContentLeft;
            } else if (primeraLinea.alineacion === 'right') {
              estiloContenido = styles.clauseContentRight;
            } else if (primeraLinea.alineacion === 'center') {
              estiloContenido = styles.clauseContentCenter;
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
                        segmento.esItalica && { fontStyle: 'italic' }
                      ].filter(Boolean)}
                    >
                      {segmento.texto}
                    </Text>
                  ))}
                </Text>
                
                {/* Resto de líneas */}
                {restoLineas.map((linea, idx) => {
                  let estiloLinea = styles.clauseContentJustify;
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
                            segmento.esItalica && { fontStyle: 'italic' }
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
            {procesarHTML(reemplazarVariables(contratoConfig.parteFinal, datosVenta, numeroContrato))
              .map((linea, index) => {
                // Determinar estilo según alineación
                let estiloParrafo = styles.paragraphJustify;
                if (linea.alineacion === 'left') {
                  estiloParrafo = styles.paragraphLeft;
                } else if (linea.alineacion === 'right') {
                  estiloParrafo = styles.paragraphRight;
                } else if (linea.alineacion === 'center') {
                  estiloParrafo = styles.paragraphCenter;
                }
                
                return (
                  <Text key={index} style={[estiloParrafo, linea.esTitulo && styles.bold]}>
                    {linea.segmentos.map((segmento, segIdx) => (
                      <Text 
                        key={segIdx}
                        style={[
                          segmento.esNegrita && styles.bold,
                          segmento.esItalica && { fontStyle: 'italic' }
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
            <Text style={styles.signatureLine}>EL VENDEDOR</Text>
          </View>
          <View style={styles.signatureBox}>
            <Text style={styles.signatureLine}>
              {datosVenta.cliente?.sexo && String(datosVenta.cliente.sexo).toUpperCase().trim() === "F" 
                ? "LA COMPRADORA" 
                : "EL COMPRADOR"}
            </Text>
          </View>
        </View>
      </Page>
    </Document>
  );
};

// Función principal para generar el contrato
export async function generarContratoPersonalizadoReactPDF(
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

  // Obtener número de contrato
  let numeroContrato = datosVenta.numeroContrato || datosVenta.numero_contrato || datosVenta.numeroVenta || "N/A";

  // Renderizar el documento usando React-PDF
  const React = await import('react');
  const { pdf } = await import('@react-pdf/renderer');
  
  const ContratoDoc = React.createElement(ContratoDocument, {
    datosVenta,
    contratoConfig,
    numeroContrato
  });
  
  const blob = await pdf(ContratoDoc).toBlob();
  
  // Abrir en nueva ventana para previsualizar
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
}

