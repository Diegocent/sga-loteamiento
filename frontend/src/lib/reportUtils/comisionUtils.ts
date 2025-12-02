// Utilidades específicas para reporte de Comisiones
import { formatCurrency } from "../utils";

export function calcularTotalesComisiones(comisiones: any[]) {
  const totales = {
    totalVendedor: 0,
    totalGeneral: 0,
    cantidadVendedores: comisiones.length,
    cantidadVentas: 0
  };

  comisiones.forEach((comision) => {
    totales.totalVendedor += comision.totalVendedor || 0;
    totales.cantidadVentas += (comision.ventas || []).length;
  });

  totales.totalGeneral = totales.totalVendedor;

  return totales;
}

export function formatearTotalesComisiones(totales: any) {
  return {
    totalVendedor: formatCurrency(totales.totalVendedor),
    totalGeneral: formatCurrency(totales.totalGeneral),
    cantidadVendedores: totales.cantidadVendedores,
    cantidadVentas: totales.cantidadVentas
  };
}

