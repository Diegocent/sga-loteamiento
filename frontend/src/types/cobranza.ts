export interface CuotaSeleccionada {
  id: number | string  // number para cuotas, 'entrega' para ítem entrega
  venta_id?: number
  numero_cuota: number
  fecha_vencimiento?: string
  capital: number
  interes: number
  iva: number
  total: number
  /** Total de la línea sin mora (plan); al cobrar antes del vencimiento capital+IVA debe coincidir con este monto. */
  total_programado?: number
  estado: string
  saldo?: number
  es_entrega?: boolean
  /** Fila de refuerzo anual (misma selección que cuotas) */
  es_refuerzo?: boolean
}

export interface DatosPagoForm {
  fecha_cobro: string
  cobrador_id: string
  concepto: string
  numero_factura: string
  tipo_pago: "normal" | "adelantado"
  monto_adelantado: number
}

