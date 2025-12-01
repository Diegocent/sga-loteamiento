// Tipos principales del sistema

export interface Fraccion {
  id: string;
  numero: string;
  nombre: string;
  distrito: string;
  departamento: string;
  numeroFinca: string;
  numeroPadron: string;
  numeroManzanas: number;
  numeroLotes: number;
  superficieLotes: number;
  superficieCalles: number;
  superficiePlaza: number;
  superficieTotal: number;
  resolucionMunicipal: string;
  fechaResolucion: Date;
  propietarios: string;
  porAdministracion: boolean;
  porVenta: boolean;
  porcentajeComision: number;
  cuotasComision: string;
  notas: string;
}

export interface Lote {
  id: string;
  fraccionId: string;
  manzana: number;
  lote: number;
  cuentaCatastral: string;
  precio: number;
  estado:
    | "Libre"
    | "Vendido"
    | "Recuperado"
    | "Cancelado"
    | "Reservado"
    | "Escandalo/No disponible";
  frente: number;
  fondo: number;
  ladoA: number;
  ladoB: number;
  ladoX: number;
  superficie: number;
  linderoNorte: string;
  linderoSur: string;
  linderoEste: string;
  linderoOeste: string;
  notas: string;
  numeroVentas: number;
}

export interface Cliente {
  id: string;
  codigo: string;
  nombre: string;
  apellido: string;
  ci: string;
  fechaNacimiento: Date;
  pais: string;
  estadoCivil: string;
  sexo: "Masculino" | "Femenino";
  titulo: string;
  direccionParticular: string;
  telefonoParticular: string;
  direccionLaboral: string;
  telefonoLaboral: string;
  telefonoMovil: string;
  notas: string;
}

export interface Vendedor {
  id: string;
  codigo: string;
  nombre: string;
  ci: string;
  direccion: string;
  telefono: string;
  iniciales: string;
  activo: boolean;
}

export interface TipoComision {
  id: string;
  codigo: string;
  descripcion: string;
  porcentaje: number;
  cuotas: string;
  vigente: boolean;
  fechaDesde: Date;
}

export interface Venta {
  id: string;
  numeroVenta: string;
  fecha: Date;
  fraccionId: string;
  manzana: number;
  lote: number;
  numeroVentas: number;
  estadoLote: "Reserva" | "Disponible para venta";
  precio: number;
  descuento: number;
  aplicarDescuento: boolean;
  ivasCuotas: 5 | 10;
  aplicarIva: boolean;
  precioNeto: number;
  formaPago: "Crédito" | "Contado";
  vendedorId: string;
  planComisionId: string;
  porcentajeComision: number;
  importeComision: number;
  cuotasComision: string;
  tipoLibreta: "Individual" | "Conjunta";
  cobrarInteres: boolean;
  ivasSobreIntereses: boolean;
  usuarioRegistra: string;
  clienteId: string;
  cantidadCuotas: number;
  fechaInicio: Date;
  diaVencimiento: number;
  tipoInteres: "Fijo" | "Variable";
  porcentajeInteres: number;
}

export interface Cuota {
  id: string;
  ventaId: string;
  numeroCuota: number;
  fechaVencimiento: Date;
  capital: number;
  interes: number;
  iva: number;
  total: number;
  pagado: boolean;
  fechaPago?: Date;
  montoPagado?: number;
}

export interface Pago {
  id: string;
  fecha: Date;
  clienteId: string;
  ventaId: string;
  cuotaId: string;
  cobradorId: string;
  concepto: string;
  importeCuota: number;
  iva: number;
  interes: number;
  otros: number;
  descuentoCapital: number;
  descuentoIntereses: number;
  subtotal: number;
  total: number;
  nuevoSaldo: number;
}

export interface Usuario {
  id: string;
  usuario: string;
  nombre: string;
  iniciales: string;
  nivelAcceso: 1 | 2 | 3 | 4;
  activo: boolean;
}

export interface ConfiguracionSistema {
  resolucionDeduccion: string;
  porcentajeDeduccion: number;
  fechaResolucionDeduccion: Date;
  vigenteDeduccion: boolean;
  porcentajeIvaCuotas: 5 | 10;
  porcentajeIvaIntereses: 5 | 10;
  aplicarDesde: Date;
  mantenerConfigAntigua: boolean;
  numeroFacturaActual: string;
  formatoNumeracion: string;
  reiniciarAnual: boolean;
  backupAutomatico: "Diario" | "Semanal";
  horaBackup: string;
  ubicacionBackup: string;
  comprimir: boolean;
  ultimoBackup?: Date;
}

export interface CierreCaja {
  id: string;
  numeroPlanilla: number;
  fechaCierre: Date;
  horaCierre: string;
  usuarioId: string;
  usuarioNombre: string;
  totalCobranzas: number;
  cantidadCobranzas: number;
  observaciones: string;
  impreso: boolean;
  fechaImpresion?: Date;
}

export interface CobranzaCierre {
  id: string;
  cierreCajaId: string;
  pagoId: string;
  fecha: Date;
  cliente: string;
  fraccion: string;
  manzana: number;
  lote: number;
  cuota: number;
  concepto: string;
  importe: number;
  cobrador: string;
}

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

export interface Descuentos {
  descuento_capital: number
  descuento_interes: number
  otros_cargos: number
}

export interface TotalesCobranza {
  cuotas: number
  capital: number
  iva: number
  interes: number
  total: number
  subtotal: number
  totalCobrar: number
}