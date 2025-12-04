export interface CuotaSeleccionada {
  id: number
  venta_id: number
  numero_cuota: number
  fecha_vencimiento: string
  capital: number
  interes: number
  iva: number
  total: number
  estado: string
  saldo: number
}

export interface DatosPagoForm {
  fecha_cobro: string
  cobrador_id: string
  concepto: string
  tipo_pago: "normal" | "adelantado"
  monto_adelantado: number
}

