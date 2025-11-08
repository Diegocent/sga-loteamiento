// Datos de prueba para los reportes

export const mockVentaData = {
  numeroVenta: "1-5-10-1",
  fraccion: "1",
  manzana: "5",
  lote: "10",
  cuentaCatastral: "19-1892-02",
  fincaMadre: "324",
  distrito: "San Bernardino",
  resolucionMunicipal: "324",
  fechaResolucion: "27/01/2025",
  superficie: {
    frente: "26.47",
    fondo: "20.58",
    ladoA: "26.47",
    ladoB: "20.58",
  },
  linderos: {
    norte: "Lote 1",
    sur: "Calle 4",
    este: "Lote 3",
    oeste: "Lote 9",
  },
  cliente: {
    nombre: "María Alejandra",
    apellido: "Lesme Vallejo",
    ci: "2.989.189",
    estadoCivil: "casada",
    direccion: "Alberdi 678 c/ Haedo, Asunción",
    telefono: "(021) 490-393",
  },
  precioTotal: 230536124,
  precioTotalLetras:
    "Doscientos treinta millones quinientos treinta y seis mil ciento veinticuatro",
  entradaInicial: 11526806,
  saldoRestante: 219009318,
  cantidadCuotas: 120,
  montoCuota: 1825077,
  diaVencimiento: 10,
};

export const mockEstadoCuentaData = {
  cliente: {
    nombre: "Francisco Encina, Leticia Encina",
  },
  numeroVenta: "212123",
  cuenta: "40194000",
  manzana: "2",
  lote: "12",
  cuotas: [
    {
      numero: 1,
      mes: "jun/2021",
      importe: 456750,
      interes: 0,
      descuento: 0,
      total: 456750,
      fechaPago: "14/06/2021",
      saldo: 39737250,
    },
    {
      numero: 2,
      mes: "jul/2021",
      importe: 456750,
      interes: 13500,
      descuento: 0,
      total: 470250,
      fechaPago: "09/08/2021",
      saldo: 39280500,
    },
    {
      numero: 3,
      mes: "ago/2021",
      importe: 456750,
      interes: 27000,
      descuento: 0,
      total: 483750,
      fechaPago: "13/09/2021",
      saldo: 38823750,
    },
    {
      numero: 4,
      mes: "sep/2021",
      importe: 456750,
      interes: 40500,
      descuento: 0,
      total: 497250,
      fechaPago: "15/11/2021",
      saldo: 38367000,
    },
    {
      numero: 5,
      mes: "oct/2021",
      importe: 456750,
      interes: 54000,
      descuento: 0,
      total: 510750,
      fechaPago: "10/01/2022",
      saldo: 37910250,
    },
  ],
};

export const mockPlanillaCajaData = {
  fraccion: "11-E-13",
  fecha: "27/10/2025",
  cobros: [
    {
      fraccion: "11",
      manzana: "E",
      lote: "13",
      ventaNumero: "11E134",
      cliente: "Jorge Adalberto Viedal Lopez",
      concepto: "Cobro cuota",
      cuota: "0/00",
      mes: "dic/24",
      importe: 487200,
      interes: 0,
      total: 487200,
      grandTotal: 487200,
    },
    {
      fraccion: "11",
      manzana: "E",
      lote: "13",
      ventaNumero: "11E134",
      cliente: "Jorge Adalberto Viedal Lopez",
      concepto: "Cobro cuota",
      cuota: "0/00",
      mes: "ene/25",
      importe: 487200,
      interes: 0,
      total: 487200,
      grandTotal: 487200,
    },
    {
      fraccion: "11",
      manzana: "E",
      lote: "13",
      ventaNumero: "11E134",
      cliente: "Jorge Adalberto Viedal Lopez",
      concepto: "Cobro cuota",
      cuota: "0/00",
      mes: "feb/25",
      importe: 487200,
      interes: 0,
      total: 487200,
      grandTotal: 487200,
    },
  ],
};

/* (additional mock data omitted in this copy but retained in original file in frontend) */

// Stubs for reportes and tesoreria that some pages expect.
export const mockClientesAtrasadosData = {
  clientes: [
    { id: 1, nombre: "Juan Pérez", deuda: 120000 },
    { id: 2, nombre: "María González", deuda: 450000 },
  ],
};

export const mockLiquidacionComisionData = {
  comisiones: [
    { vendedor: "Pedro Martínez", monto: 12000 },
    { vendedor: "Ana López", monto: 8000 },
  ],
};

export const mockRegistroLotesData = {
  registros: [{ cliente: "Familia Díaz", lote: "1-5-10", fecha: "01/01/2025" }],
};

export const mockListadoReclamoData = {
  reclamos: [
    { cliente: "Inquilinos S.R.L.", motivo: "Falta pago", monto: 350000 },
  ],
};

export const mockConsultaTransferenciasData = {
  transferencias: [
    {
      desde: "Cuenta A",
      hacia: "Cuenta B",
      monto: 450000,
      fecha: "02/02/2025",
    },
  ],
};

export const mockReporteSaldoPorFraccionData = {
  saldos: [
    { fraccion: "1", saldo: 1230000 },
    { fraccion: "2", saldo: 540000 },
  ],
};

export const mockComparativoCobranzaData = {
  comparativo: [{ periodoA: 1200000, periodoB: 900000 }],
};

import { Pago } from "@/types";

export const mockPagos: Pago[] = [
  {
    id: "1",
    fecha: new Date("2025-10-01"),
    clienteId: "cli-1",
    ventaId: "v-1",
    cuotaId: "c-1",
    cobradorId: "cob-1",
    concepto: "Cobro cuota",
    importeCuota: 487200,
    iva: 0,
    interes: 0,
    otros: 0,
    descuentoCapital: 0,
    descuentoIntereses: 0,
    subtotal: 487200,
    total: 487200,
    nuevoSaldo: 0,
  },
  {
    id: "2",
    fecha: new Date("2025-10-15"),
    clienteId: "cli-2",
    ventaId: "v-2",
    cuotaId: "c-2",
    cobradorId: "cob-1",
    concepto: "Cobro cuota",
    importeCuota: 300000,
    iva: 0,
    interes: 0,
    otros: 0,
    descuentoCapital: 0,
    descuentoIntereses: 0,
    subtotal: 300000,
    total: 300000,
    nuevoSaldo: 0,
  },
  {
    id: "3",
    fecha: new Date("2025-11-01"),
    clienteId: "cli-3",
    ventaId: "v-3",
    cuotaId: "c-3",
    cobradorId: "cob-2",
    concepto: "Cobro cuota",
    importeCuota: 150000,
    iva: 0,
    interes: 0,
    otros: 0,
    descuentoCapital: 0,
    descuentoIntereses: 0,
    subtotal: 150000,
    total: 150000,
    nuevoSaldo: 0,
  },
];
