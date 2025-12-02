// Utilidades específicas para reporte de Estado de Cuenta
import { formatCurrency } from "../utils";

export function calcularTotalesEstadoCuenta(cuotas: any[]) {
  const totales = {
    totalImporte: 0,
    totalInteres: 0,
    totalDescuento: 0,
    totalCuotas: 0,
    totalPagado: 0,
    totalAdeudado: 0
  };

  cuotas.forEach((cuota) => {
    totales.totalImporte += cuota.importe || 0;
    totales.totalInteres += cuota.interes || 0;
    totales.totalDescuento += cuota.descuento || 0;
    totales.totalCuotas += cuota.total || 0;
    
    if (cuota.fechaPago) {
      totales.totalPagado += cuota.total || 0;
    } else {
      totales.totalAdeudado += cuota.saldo || cuota.total || 0;
    }
  });

  return totales;
}

export function formatearTotalesEstadoCuenta(totales: any) {
  return {
    importe: formatCurrency(totales.totalImporte),
    interes: formatCurrency(totales.totalInteres),
    descuento: formatCurrency(totales.totalDescuento),
    total: formatCurrency(totales.totalCuotas),
    pagado: formatCurrency(totales.totalPagado),
    adeudado: formatCurrency(totales.totalAdeudado)
  };
}

