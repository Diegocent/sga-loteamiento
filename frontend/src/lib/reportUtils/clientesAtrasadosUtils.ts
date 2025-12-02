// Utilidades específicas para reporte de Clientes Atrasados
import { formatCurrency } from "../utils";

export function calcularTotalesClientesAtrasados(clientes: any[]) {
  const totales = {
    totalImporteCuotas: 0,
    totalIntereses: 0,
    totalDeuda: 0,
    cantidadClientes: clientes.length,
    totalDiasAtraso: 0
  };

  clientes.forEach((cliente) => {
    totales.totalImporteCuotas += cliente.importeCuotas || 0;
    totales.totalIntereses += cliente.intereses || 0;
    totales.totalDeuda += cliente.totalDeuda || 0;
    totales.totalDiasAtraso += cliente.atraso || 0;
  });

  return totales;
}

export function formatearTotalesClientesAtrasados(totales: any) {
  return {
    importeCuotas: formatCurrency(totales.totalImporteCuotas),
    intereses: formatCurrency(totales.totalIntereses),
    deuda: formatCurrency(totales.totalDeuda),
    cantidadClientes: totales.cantidadClientes,
    promedioDiasAtraso: totales.cantidadClientes > 0 
      ? Math.round(totales.totalDiasAtraso / totales.cantidadClientes) 
      : 0
  };
}

