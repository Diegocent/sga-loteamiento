/**
 * Convierte un número a palabras en español (Paraguay)
 * Soporta números hasta 999.999.999.999
 */

const unidades = [
  "cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"
];

const decenas = [
  "", "", "veinte", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"
];

const decenasEspeciales = [
  "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve"
];

const centenas = [
  "", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"
];

function convertirGrupo(num: number): string {
  if (num === 0) return "";
  if (num === 100) return "cien";
  
  const c = Math.floor(num / 100);
  const d = Math.floor((num % 100) / 10);
  const u = num % 10;
  
  let resultado = "";
  
  // Centenas
  if (c > 0) {
    resultado += centenas[c] + " ";
  }
  
  // Decenas y unidades
  if (d === 1) {
    resultado += decenasEspeciales[u];
  } else if (d > 1) {
    resultado += decenas[d];
    if (u > 0) {
      resultado += " y " + unidades[u];
    }
  } else if (u > 0) {
    resultado += unidades[u];
  }
  
  return resultado.trim();
}

export function numeroALetras(num: number): string {
  if (num === 0) return "cero";
  
  const numStr = Math.floor(num).toString();
  const partes = numStr.split("").reverse();
  
  // Dividir en grupos de 3
  const grupos: number[] = [];
  for (let i = 0; i < partes.length; i += 3) {
    const grupo = partes.slice(i, i + 3).reverse().join("");
    grupos.push(parseInt(grupo));
  }
  
  const escalas = ["", "mil", "millón", "mil millones"];
  const resultado: string[] = [];
  
  for (let i = 0; i < grupos.length; i++) {
    const grupo = grupos[i];
    if (grupo > 0) {
      let texto = convertirGrupo(grupo);
      
      if (i > 0 && grupo === 1 && i === 1) {
        texto = "mil";
      } else if (i > 0 && grupo === 1 && i === 2) {
        texto = "un millón";
      } else if (i > 0 && grupo > 1) {
        // Usar "millones" en plural cuando sea mayor a 1 millón
        if (i === 2) {
          texto += " millones";
        } else {
          texto += " " + escalas[i];
        }
      }
      
      resultado.unshift(texto);
    }
  }
  
  return resultado.join(" ").trim();
}

export function numeroALetrasGuaranies(num: number): string {
  const letras = numeroALetras(num);
  const letrasCapitalizadas = letras.charAt(0).toUpperCase() + letras.slice(1);
  
  // Si termina en "millones" o "millón", agregar "de" antes de "guaraníes"
  if (letrasCapitalizadas.endsWith("millones") || letrasCapitalizadas.endsWith("millón")) {
    return letrasCapitalizadas + " de guaraníes";
  }
  
  return letrasCapitalizadas + " guaraníes";
}

