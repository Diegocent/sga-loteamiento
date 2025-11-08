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

export const mockClientesAtrasadosData = {
  fraccion: "10 María Emilia III",
  fechaCorte: "27/10/2025",
  fecha: "27/10/2025",
  clientes: [
    {
      manzana: "1",
      lote: "1",
      cliente: "Marta Elizabeth Freitas Cabre, Hector D",
      direccion: "Barrio Cobre",
      telefono: "0984943846",
      vtoUltPago: "24/10/202",
      fecUltPago: "14/06/2021",
      ultPagada: "0",
      ultAtras: "10/130",
      atraso: "6",
      importeCuotas: 8500000,
      intereses: 0,
      totalDeuda: 110500000,
      observacion: "",
    },
    {
      manzana: "1",
      lote: "3",
      cliente: "Villalba Nuez, Sergio David",
      direccion: "Barrio Cobre",
      telefono: "",
      vtoUltPago: "24/10/202",
      fecUltPago: "09/08/2021",
      ultPagada: "0",
      ultAtras: "10/130",
      atraso: "7,7",
      importeCuotas: 8500000,
      intereses: 0,
      totalDeuda: 110500000,
      observacion: "",
    },
  ],
};

export const mockLiquidacionComisionData = {
  fechaDesde: "31/08/2025",
  fechaHasta: "27/10/2025",
  comisiones: [
    {
      vendedor: "Erika SantaCruz",
      fraccion: "María",
      manzana: "III",
      ventas: [
        {
          manzana: "4",
          lote: "7",
          cliente: "Rodolfo Daniel Robo Martinez, Pía de la",
          cuota: "2/5",
          porcentaje: "30,0",
          importe: 837438,
          fechaPago: "2/130  08/09/2025",
          comision: 251231,
        },
        {
          manzana: "4",
          lote: "7",
          cliente: "Rodolfo Daniel Robo Martinez, Pía de la",
          cuota: "3/5",
          porcentaje: "30,0",
          importe: 837438,
          fechaPago: "3/130  06/10/2025",
          comision: 251231,
        },
      ],
      totalFraccion: 2512314,
      totalVendedor: 2512314,
      totalGeneral: 2512314,
    },
  ],
  // Ejemplos para el bloque de resumen (iva y resolución)
  ivaPorcentaje: 0.05,
  resolucionNumero: "Res. 123/25",
  resolucionMonto: 49000,
  fechaReporte: "27/10/2025",
};

// Mock para consulta de transferencias
export const mockConsultaTransferenciasData = {
  fechaDesde: "01/10/2025",
  fechaHasta: "27/10/2025",
  transferencias: [
    {
      fecha: "02/10/2025",
      cuentaOrigen: "CTA-001",
      cuentaDestino: "CTA-VENTAS",
      cliente: "María Alejandra",
      concepto: "Transferencia cobro cuota",
      monto: 487200,
      referencia: "TR-2025-0001",
    },
    {
      fecha: "10/10/2025",
      cuentaOrigen: "CTA-002",
      cuentaDestino: "CTA-ADMIN",
      cliente: "Rodolfo D Robo",
      concepto: "Reembolso gasto",
      monto: 250000,
      referencia: "TR-2025-0002",
    },
  ],
};

// Mock para reporte de saldo por fracción (mes actual) — cuánto se debe cobrar por lote
export const mockReporteSaldoPorFraccionData = {
  fraccion: "María Emilia III",
  mes: "10/2025",
  lotes: [
    {
      manzana: "1",
      lote: "5",
      estado: "Vendido",
      cliente: "Caballero, Sebastian",
      montoARecaudar: 3342000,
      cuotasVencidasRango: "45-51",
      cuotasDetalle: [
        { numero: 45, mes: "jun/2025", importe: 556500 },
        { numero: 46, mes: "jul/2025", importe: 556500 },
      ],
    },
    {
      manzana: "2",
      lote: "12",
      estado: "Vendido",
      cliente: "Nidia Claudia Bareiro",
      montoARecaudar: 5176500,
      cuotasVencidasRango: "20-22",
      cuotasDetalle: [
        { numero: 20, mes: "ago/2025", importe: 1725500 },
        { numero: 21, mes: "sep/2025", importe: 1725500 },
        { numero: 22, mes: "oct/2025", importe: 1725500 },
      ],
    },
    // Lote no vendido: no mostrar cliente ni detalle de cuotas, usar el valor total del lote
    {
      manzana: "3",
      lote: "20",
      estado: "No vendido",
      // Monto a recaudar para lotes no vendidos representa el valor total del lote
      montoARecaudar: 12000000,
      // no incluir cliente, cuotasVencidasRango ni cuotasDetalle
    },
  ],
};

export const mockRegistroLotesData = {
  fraccion: "Guilhermito II",
  manzana: "4",
  lote: "4",
  cliente: "Freites Caceres, Adrian",
  pagos: [
    {
      fecha: "04/06/2018",
      cobrador: "Oficina",
      cuota: "1/120",
      importe: 456750,
      interes: 0,
      total: 456750,
      saldo: 16696750,
    },
    {
      fecha: "31/08/2018",
      cobrador: "Oficina",
      cuota: "2/120",
      importe: 456750,
      interes: 0,
      total: 456750,
      saldo: 16240000,
    },
    {
      fecha: "03/12/2018",
      cobrador: "Oficina",
      cuota: "3/120",
      importe: 456750,
      interes: 40500,
      total: 497250,
      saldo: 15783250,
    },
  ],
};

export const mockListadoReclamoData = {
  fraccion: "10",
  nombreFraccion: "María Emilia III",
  fechaCorte: "27/10/2025",
  fecha: "27/10/2025",
  clientes: [
    {
      manzana: "1",
      lote: "5",
      cliente: "Caballero, Sebastian",
      direccion: "Barrio Cobre",
      telefono: "0984943846",
      vtoUltPago: "17/04/2025",
      fecUltPago: "13/10/2025",
      ultPagada: "51/130",
      ultAtras: "6",
      atraso: "6",
      importeCuotas: 3342000,
      totalPagado: 548768,
      intereses: 271640,
      totalDeuda: 3613640,
      observacion: "",
    },
    {
      manzana: "2",
      lote: "12",
      cliente: "Nidia Claudia Bareiro",
      direccion: "En el mismo o Lote",
      telefono: "",
      vtoUltPago: "11/12/2022",
      fecUltPago: "13/02/2023",
      ultPagada: "22/60",
      ultAtras: "34",
      atraso: "34",
      importeCuotas: 5176500,
      totalPagado: 150000,
      intereses: 2776950,
      totalDeuda: 7953450,
      observacion: "",
    },
  ],
};

// Mock para reporte comparativo: cobranza ideal vs cobranza real
export const mockComparativoCobranzaData = {
  fraccion: "María Emilia III",
  mes: "10/2025",
  filas: [
    {
      manzana: "1",
      lote: "5",
      cliente: "Caballero, Sebastian",
      cobranzaIdeal: 3342000,
      cobranzaReal: 548768,
      cuotasNoCobradas: "45-51",
      detalleIdeal: [
        { numero: 45, mes: "jun/2025", importe: 556500 },
        { numero: 46, mes: "jul/2025", importe: 556500 },
      ],
      detalleReal: [{ numero: 45, mes: "jun/2025", importe: 200000 }],
    },
    {
      manzana: "2",
      lote: "12",
      cliente: "Nidia Claudia Bareiro",
      cobranzaIdeal: 5176500,
      cobranzaReal: 150000,
      cuotasNoCobradas: "20-22",
      detalleIdeal: [
        { numero: 20, mes: "ago/2025", importe: 1725500 },
        { numero: 21, mes: "sep/2025", importe: 1725500 },
        { numero: 22, mes: "oct/2025", importe: 1725500 },
      ],
      detalleReal: [],
    },
  ],
};

// Exportar un array de pagos de ejemplo para componentes que lo importan como `mockPagos`
// (por compatibilidad con imports existentes en la app)
export const mockPagos = mockRegistroLotesData.pagos;
