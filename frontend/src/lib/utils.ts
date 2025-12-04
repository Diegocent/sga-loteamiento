import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("es-PY", {
    style: "currency",
    currency: "PYG",
    minimumFractionDigits: 0,
  }).format(value);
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
    // Si es string, intentar parsear (puede venir ya formateado o sin formato)
    const cleaned = value.replace(/\./g, "").replace(/,/g, ".");
    numValue = Number.parseFloat(cleaned);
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
  // Remover separadores de miles (puntos) y convertir coma decimal a punto
  const cleaned = value.replace(/\./g, "").replace(/,/g, ".");
  const parsed = Number.parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("es-PY").format(d);
}

export function validateVentaFormat(value: string): boolean {
  // Formato: fracción-manzana-lote-número
  const regex = /^\d+-\d+-\d+-\d+$/;
  return regex.test(value);
}
