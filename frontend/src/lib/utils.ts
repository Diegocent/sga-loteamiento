import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number | string | null | undefined): string {
  // Manejar valores null, undefined, NaN o strings vacíos
  if (value === null || value === undefined || value === "" || value === "NaN") {
    return "Gs. 0";
  }
  
  // Convertir string a número si es necesario
  const numValue = typeof value === "string" ? parseFloat(value) : value;
  
  // Verificar si es NaN después de la conversión
  if (isNaN(numValue) || !isFinite(numValue)) {
    return "Gs. 0";
  }
  
  return new Intl.NumberFormat("es-PY", {
    style: "currency",
    currency: "PYG",
    minimumFractionDigits: 0,
  }).format(numValue);
}

export function formatNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") {
    return "0";
  }
  const numValue = typeof value === "string" ? Number.parseFloat(value) : value;
  if (isNaN(numValue)) {
    return "0";
  }
  return new Intl.NumberFormat("es-PY", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(numValue);
}

// Función para formatear números en inputs (quita el formato al editar)
export function formatNumberInput(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") {
    return "";
  }
  let numValue: number;
  if (typeof value === "string") {
    numValue = parseFormattedNumber(value);
  } else {
    numValue = value;
  }
  if (isNaN(numValue) || numValue === 0) {
    return "";
  }
  return new Intl.NumberFormat("es-PY", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(numValue);
}

// Función para parsear números formateados (quita separadores de miles)
export function parseFormattedNumber(value: string): number {
  if (!value || value === "") {
    return 0;
  }

  // Si tiene coma, asumimos formato ES-PY correcto (puntos miles, coma decimal)
  if (value.includes(",")) {
    const cleaned = value.replace(/\./g, "").replace(/,/g, ".");
    const parsed = Number.parseFloat(cleaned);
    return isNaN(parsed) ? 0 : parsed;
  }

  // Si solo tiene puntos
  if (value.includes(".")) {
    const parts = value.split(".");
    const lastPart = parts[parts.length - 1];

    // Si la última parte no tiene 3 dígitos, probablemente sea un decimal (ej: 10.5, 12.00)
    // Si tiene 3 dígitos, asumimos que es separador de miles (ej: 1.000)
    if (lastPart.length !== 3) {
      // Reemplazar el último punto por un marcador temporal, quitar los demás puntos, y luego restaurar el punto decimal
      const temp = value.substring(0, value.lastIndexOf(".")).replace(/\./g, "") + "." + lastPart;
      const parsed = Number.parseFloat(temp);
      return isNaN(parsed) ? 0 : parsed;
    }
  }

  // Comportamiento estándar (asumir punto es miles)
  const cleaned = value.replace(/\./g, "").replace(/,/g, ".");
  const parsed = Number.parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? parseLocalDate(date) ?? new Date(date) : date;
  return new Intl.DateTimeFormat("es-PY").format(d);
}

export function parseLocalDate(value: string | Date | null | undefined): Date | null {
  if (value == null) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  const s = String(value).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(s)) {
    const isoDate = s.includes("T") ? s.split("T")[0] : s;
    const parts = isoDate.split("-");
    if (parts.length === 3) {
      const y = Number(parts[0]);
      const m = Number(parts[1]);
      const d = Number(parts[2]);
      if (!Number.isNaN(y) && !Number.isNaN(m) && !Number.isNaN(d)) {
        return new Date(y, m - 1, d);
      }
    }
  }
  const dt = new Date(s);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function validateVentaFormat(value: string): boolean {
  // Formato: fracción-manzana-lote-número
  const regex = /^\d+-\d+-\d+-\d+$/;
  return regex.test(value);
}

export function generateInitials(name: string): string {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  let initials = "";
  for (const part of parts) {
    if (part.length > 0) {
      initials += part[0].toUpperCase();
    }
  }
  return initials.slice(0, 4);
}
