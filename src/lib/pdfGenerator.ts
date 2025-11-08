import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency } from "./utils";
import type { CierreCaja, Pago } from "@/types";
import { format } from "date-fns";

// Datos de la empresa
const EMPRESA = {
  nombre: "SERINMSA Inmobiliaria",
  direccion: "Alberdi 678 c/ Haedo",
  telefono: "Tel: 490-393",
  fax: "Fax: 496-330",
  ciudad: "Asunción - Paraguay",
  email: "tonymen17@gmail.com",
};

// Colores corporativos
const COLORS = {
  primary: "#0891b2", // cyan-600
  secondary: "#06b6d4", // cyan-500
  text: "#1f2937", // gray-800
  lightGray: "#f3f4f6", // gray-100
};

// Función para agregar el logo y header
function addHeader(doc: jsPDF, titulo: string) {
  // Logo placeholder (en producción, usar imagen real)
  doc.setFillColor(COLORS.primary);
  doc.rect(20, 10, 30, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text("S", 28, 28);

  // Información de la empresa
  doc.setTextColor(COLORS.text);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(EMPRESA.nombre, 55, 20);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(EMPRESA.direccion, 55, 27);
  doc.text(`${EMPRESA.telefono}     ${EMPRESA.fax}`, 55, 32);
  doc.text(EMPRESA.ciudad, 55, 37);

  // Título del documento
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(titulo, doc.internal.pageSize.getWidth() / 2, 50, {
    align: "center",
  });

  return 60; // Retorna la posición Y donde continuar
}

// Función para agregar el footer con silueta cyan
function addFooter(doc: jsPDF) {
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Silueta ondulada cyan en la parte inferior
  doc.setFillColor(COLORS.secondary);

  // Crear efecto de olas
  const waveHeight = 20;
  const waveY = pageHeight - waveHeight;

  doc.rect(0, waveY, pageWidth, waveHeight, "F");

  // Agregar curvas para simular olas
  doc.setFillColor(COLORS.primary);
  for (let i = 0; i < pageWidth; i += 40) {
    doc.ellipse(i, waveY + 5, 20, 8, "F");
  }
}

// Generar Contrato de Venta
export function generarContratoVenta(datosVenta: any) {
  const doc = new jsPDF();

  let yPos = addHeader(
    doc,
    `CONTRATO DE COMPRAVENTA Nº ${datosVenta.numeroVenta}`
  );

  // Información de la fracción y lote
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(
    `FRACCIÓN ${datosVenta.fraccion} - MANZANA: ${datosVenta.manzana} LOTE ${datosVenta.lote}`,
    20,
    yPos
  );
  yPos += 7;

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`CTA.CTE.CTRAL.${datosVenta.cuentaCatastral}`, 20, yPos);
  yPos += 10;

  // Superficie y linderos
  doc.setFont("helvetica", "bold");
  doc.text("SUPERFICIE Y LINDEROS:", 20, yPos);
  yPos += 6;
  doc.setFont("helvetica", "normal");
  doc.text(
    `N: Mide ${datosVenta.superficie.frente}m y linda con ${datosVenta.linderos.norte}`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `S: Mide ${datosVenta.superficie.fondo}m y linda con ${datosVenta.linderos.sur}`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `E: Mide ${datosVenta.superficie.ladoA}m y linda con ${datosVenta.linderos.este}`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `O: Mide ${datosVenta.superficie.ladoB}m y linda con ${datosVenta.linderos.oeste}`,
    20,
    yPos
  );
  yPos += 10;

  // Compradora
  doc.setFont("helvetica", "bold");
  doc.text("COMPRADORA:", 20, yPos);
  yPos += 6;
  doc.setFont("helvetica", "normal");
  doc.text(
    `${datosVenta.cliente.nombre} ${datosVenta.cliente.apellido}`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `En la Ciudad de Asunción, a los ${new Date().getDate()} días del mes de ${new Date().toLocaleDateString(
      "es-ES",
      { month: "long" }
    )} de ${new Date().getFullYear()}`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `C.I.Nº ${datosVenta.cliente.ci}, ${datosVenta.cliente.estadoCivil}, en adelante LA COMPRADORA, domiciliado`,
    20,
    yPos
  );
  yPos += 5;
  doc.text(
    `en ${datosVenta.cliente.direccion}, convienen en suscribir el presente contrato de compraventa`,
    20,
    yPos
  );
  yPos += 5;
  doc.text("de terreno, sujeto a las siguientes cláusulas:", 20, yPos);
  yPos += 10;

  // Cláusulas
  const clausulas = [
    {
      titulo: "PRIMERA:",
      texto: `EL VENDEDOR vende A LA COMPRADORA un lote baldío individualizado como LOTE Nº ${datosVenta.lote} de la MANZANA ${datosVenta.manzana} de la FRACCIÓN ${datosVenta.fraccion}, con CTA.CTE.CTRAL. ${datosVenta.cuentaCatastral} que se desprende de la FINCA MADRE Nº ${datosVenta.fincaMadre} del DISTRITO ${datosVenta.distrito}, aprobado como loteamiento por Resolución Nº ${datosVenta.resolucionMunicipal} de la Municipalidad en fecha ${datosVenta.fechaResolucion}.`,
    },
    {
      titulo: "SEGUNDA:",
      texto: `La venta se realiza por la suma de ${formatCurrency(
        datosVenta.precioTotal
      )} Guaraníes (${
        datosVenta.precioTotalLetras
      }), que deberá abonar al VENDEDOR en la siguiente forma: en este acto la entrega del 5% equivalente a ${formatCurrency(
        datosVenta.entradaInicial
      )} Guaraníes como señal y a cuenta del precio, y el saldo restante de ${formatCurrency(
        datosVenta.saldoRestante
      )} Guaraníes en ${
        datosVenta.cantidadCuotas
      } Cuotas mensuales y consecutivas de ${formatCurrency(
        datosVenta.montoCuota
      )} Guaraníes cada una, con vencimiento el día ${
        datosVenta.diaVencimiento
      } de cada mes.`,
    },
    {
      titulo: "TERCERA:",
      texto: `Los pagos deberán hacerse del 1 al 10 de cada mes, por medio de transferencia bancaria a la cuenta del vendedor cuyos datos bancarios serán proporcionados. La empresa designa como ADMINISTRADORA, en depósito y en las oficinas de ${EMPRESA.nombre}, en ${EMPRESA.direccion} – Asunción. Empresa que es designada por el vendedor como ADMINISTRADORA, para el cobro de las cuotas oficiales de la empresa.`,
    },
    {
      titulo: "CUARTA:",
      texto: `El mero vencimiento del plazo fijado en la cláusula tercera, constituirá en mora a la compradora, sin necesidad de requerimiento judicial o extrajudicial alguno y los gastos de reclamo de cuotas atrasadas serán por cuenta exclusiva de la compradora. Las cuotas en mora tendrán un reajuste del 3% por cada mes de atraso.`,
    },
    {
      titulo: "QUINTA:",
      texto: `La falta de pago de las cuotas, consecutivas o no, conforme a la ley de loteamiento producirá la rescisión del presente contrato, de pleno derecho, con la pérdida de las cuotas ya abonadas quedando facultado el vendedor a tomar posesión del lote y pedir el levantamiento de la inscripción en este contrato en las instituciones correspondientes.`,
    },
    {
      titulo: "SEXTA:",
      texto: `Si el contrato se rescindiere por falta de pago, las mejoras introducidas por la compradora serán de su propiedad, y podrá retirarlas en el plazo de 30 días, vencido dicho plazo, las mejoras quedarán en el mismo lote, por el vendedor sin derecho facultados a levantarlas. Si este no lo retira en ese plazo, la Administradora y el vendedor quedan liberados de toda responsabilidad.`,
    },
    {
      titulo: "SÉPTIMA:",
      texto: `En caso de que se levantasen las mejoras, haya riesgo de que se pierda todo el valor económico de los materiales, el lote se subastará con las mismas, y con lo producido se liquidará el precio obtenido de la subasta se descontará también el monto correspondiente al excedente de titular de las mejoras. En la liquidación final del precio obtenido de la subasta se descontará también el monto correspondiente a la cláusula 4ta. Más los gastos.`,
    },
  ];

  clausulas.forEach((clausula) => {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.text(clausula.titulo, 20, yPos);
    yPos += 6;

    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(clausula.texto, 170);
    doc.text(lines, 20, yPos);
    yPos += lines.length * 5 + 5;
  });

  // Firmas
  if (yPos > 220) {
    doc.addPage();
    yPos = 20;
  }

  yPos += 20;
  doc.line(30, yPos, 90, yPos);
  doc.line(120, yPos, 180, yPos);
  yPos += 5;
  doc.text("EL VENDEDOR", 45, yPos);
  doc.text("LA COMPRADORA", 130, yPos);

  addFooter(doc);

  doc.save(`Contrato_${datosVenta.numeroVenta}.pdf`);
}

// Generar Estado de Cuenta
export function generarEstadoCuenta(datos: any) {
  const doc = new jsPDF();

  let yPos = addHeader(doc, "Estado de cuenta");

  // Información del cliente
  doc.setFontSize(10);
  doc.text(`Cliente: ${datos.cliente.nombre}`, 20, yPos);
  doc.text(`Cuenta: ${datos.numeroVenta}`, 120, yPos);
  yPos += 6;
  doc.text(`Venta: ${datos.numeroVenta}`, 20, yPos);
  doc.text(`Manzana: ${datos.manzana}  Lote: ${datos.lote}`, 120, yPos);
  yPos += 10;

  // Tabla de cuotas
  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Cuota",
        "Mes",
        "Importe",
        "Interés",
        "Descuento",
        "Total",
        "Fec. Pago",
        "Saldo",
      ],
    ],
    body: datos.cuotas.map((c: any) => [
      c.numero,
      c.mes,
      formatCurrency(c.importe),
      formatCurrency(c.interes),
      formatCurrency(c.descuento),
      formatCurrency(c.total),
      c.fechaPago || "-",
      formatCurrency(c.saldo),
    ]),
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 8 },
  });

  addFooter(doc);
  doc.save(`Estado_Cuenta_${datos.cliente.nombre}.pdf`);
}

// Generar Planilla de Caja
// generarPlanillaCaja: acepta dos formas de invocación para compatibilidad con mocks:
// 1) generarPlanillaCaja(cierre: CierreCaja, cobranzas: Pago[])
// 2) generarPlanillaCaja(mockPlanillaCajaData)  -> construye un cierre temporal y mapea los 'cobros'
export function generarPlanillaCaja(cierreOrMock: any, cobranzasParam?: any[]) {
  const doc = new jsPDF("landscape");

  // Normalizar argumentos: detectar si pasaron un CierreCaja o el mockPlanillaCajaData
  let cierre: CierreCaja;
  let cobranzas: any[] = [];

  if (
    cierreOrMock &&
    typeof cierreOrMock === "object" &&
    cierreOrMock.numeroPlanilla !== undefined
  ) {
    cierre = cierreOrMock as CierreCaja;
    cobranzas = cobranzasParam || [];
  } else if (
    cierreOrMock &&
    typeof cierreOrMock === "object" &&
    cierreOrMock.cobros
  ) {
    // Caso: mockPlanillaCajaData
    const mock = cierreOrMock;
    cierre = {
      id: `mock-${Date.now()}`,
      numeroPlanilla: mock.numeroPlanilla ?? 0,
      fechaCierre: mock.fecha ? new Date(mock.fecha) : new Date(),
      horaCierre: new Date().toLocaleTimeString(),
      usuarioId: mock.usuarioId ?? "",
      usuarioNombre: mock.usuarioNombre ?? "",
      totalCobranzas: mock.cobros
        ? mock.cobros.reduce((s: number, c: any) => s + (c.total || 0), 0)
        : 0,
      cantidadCobranzas: mock.cobros ? mock.cobros.length : 0,
      observaciones: mock.observaciones ?? "",
      impreso: false,
    } as CierreCaja;

    // Normalizar cada cobro a la estructura mínima que usa el PDF (fechas y totales)
    cobranzas = (mock.cobros || []).map(
      (c: any, idx: number) =>
        ({
          id: c.id ?? `mock-${idx}`,
          fecha: c.fecha ?? mock.fecha ?? new Date().toISOString(),
          clienteId: c.cliente ?? "",
          ventaId: c.ventaNumero ?? "",
          cuotaId: c.cuota ?? "",
          cobradorId: c.cobrador ?? "",
          concepto: c.concepto ?? "",
          importeCuota: c.importe ?? c.total ?? 0,
          iva: c.iva ?? 0,
          interes: c.interes ?? 0,
          otros: c.otros ?? 0,
          descuentoCapital: c.descuentoCapital ?? 0,
          descuentoIntereses: c.descuentoIntereses ?? 0,
          subtotal: c.subtotal ?? c.importe ?? c.total ?? 0,
          total: c.total ?? c.importe ?? 0,
          nuevoSaldo: c.saldo ?? 0,
        } as Pago)
    );
  } else {
    // Fallback conservador
    cierre = cierreOrMock as CierreCaja;
    cobranzas = cobranzasParam || [];
  }

  let yPos = addHeader(doc, "Planilla de Caja");

  // Información del cierre
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(`Planilla N°: ${cierre.numeroPlanilla}`, 20, yPos);
  doc.text(
    `Fecha de Cierre: ${format(new Date(cierre.fechaCierre), "dd/MM/yyyy")}`,
    120,
    yPos
  );
  doc.text(`Hora: ${cierre.horaCierre}`, 220, yPos);
  yPos += 6;

  doc.setFont("helvetica", "normal");
  doc.text(`Usuario: ${cierre.usuarioNombre}`, 20, yPos);
  doc.text(`Total Cobranzas: ${cierre.cantidadCobranzas}`, 120, yPos);
  yPos += 10;

  // Tabla de cobranzas
  const tableData = (cobranzas || []).map((pago: any, index: number) => [
    (index + 1).toString(),
    format(new Date(pago.fecha), "dd/MM/yyyy"),
    `Cliente ${pago.clienteId}`,
    `Venta ${pago.ventaId}`,
    pago.concepto,
    `Cuota ${pago.cuotaId}`,
    formatCurrency(pago.importeCuota),
    formatCurrency(pago.iva),
    formatCurrency(pago.interes),
    formatCurrency(pago.total),
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "N°",
        "Fecha",
        "Cliente",
        "Venta",
        "Concepto",
        "Cuota",
        "Importe",
        "IVA",
        "Interés",
        "Total",
      ],
    ],
    body: tableData,
    foot: [
      [
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "TOTAL:",
        formatCurrency(cierre.totalCobranzas),
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: COLORS.primary, fontSize: 8 },
    footStyles: { fillColor: COLORS.lightGray, fontStyle: "bold", fontSize: 9 },
    styles: { fontSize: 7 },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 22 },
      2: { cellWidth: 40 },
      3: { cellWidth: 25 },
      4: { cellWidth: 35 },
      5: { cellWidth: 20 },
      6: { cellWidth: 25, halign: "right" },
      7: { cellWidth: 20, halign: "right" },
      8: { cellWidth: 20, halign: "right" },
      9: { cellWidth: 25, halign: "right" },
    },
  });

  // Observaciones si existen
  if (cierre.observaciones) {
    const finalY = (doc as any).lastAutoTable.finalY || yPos;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Observaciones:", 20, finalY + 10);
    doc.setFont("helvetica", "normal");
    const obsLines = doc.splitTextToSize(cierre.observaciones, 250);
    doc.text(obsLines, 20, finalY + 16);
  }

  addFooter(doc);
  doc.save(
    `Planilla_Caja_${cierre.numeroPlanilla}_${format(
      new Date(cierre.fechaCierre),
      "ddMMyyyy"
    )}.pdf`
  );
}

// Generar Informe de Clientes Atrasados
export function generarClientesAtrasados(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = addHeader(doc, "Informe de Clientes Atrasados");

  doc.setFontSize(10);
  doc.text(`Fracción: ${datos.fraccion}`, 20, yPos);
  doc.text(`Vencidos Hasta el: ${datos.fechaCorte}`, 240, yPos);
  yPos += 10;

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Manzana, Lote y Titular",
        "Dirección",
        "Teléfono",
        "Vto Ult Pago",
        "Fec. Ult Pago",
        "Ult Pagada",
        "Ult Atras",
        "Atraso",
        "Importe Cuotas+Iva",
        "Intereses +Iva",
        "Total Deuda",
        "Observación",
      ],
    ],
    body: datos.clientes.map((c: any) => [
      `${c.manzana}, ${c.lote}\n${c.cliente}`,
      c.direccion,
      c.telefono,
      c.vtoUltPago,
      c.fecUltPago,
      c.ultPagada,
      c.ultAtras,
      c.atraso,
      formatCurrency(c.importeCuotas),
      formatCurrency(c.intereses),
      formatCurrency(c.totalDeuda),
      c.observacion,
    ]),
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 6 },
  });

  addFooter(doc);
  doc.save(`Clientes_Atrasados_${datos.fecha}.pdf`);
}

// Generar Liquidación de Comisión por Vendedor
export function generarLiquidacionComision(datos: any) {
  const doc = new jsPDF();

  let yPos = addHeader(doc, "Liquidación de Comisión por Vendedor");

  doc.setFontSize(10);
  doc.text(`Desde el: ${datos.fechaDesde}`, 20, yPos);
  doc.text(`Hasta el: ${datos.fechaHasta}`, 120, yPos);
  yPos += 10;

  doc.setFont("helvetica", "bold");
  doc.text(`Manzana, Lote y Cliente`, 20, yPos);
  doc.text(`Cuota`, 100, yPos);
  doc.text(`%`, 120, yPos);
  doc.text(`Importe y Cuota`, 140, yPos);
  doc.text(`Fec. Pago`, 170, yPos);
  doc.text(`Comisión`, 190, yPos);
  yPos += 6;

  doc.setFont("helvetica", "normal");
  datos.comisiones.forEach((c: any) => {
    if (yPos > 270) {
      doc.addPage();
      yPos = 20;
    }

    doc.text(`${c.vendedor}`, 20, yPos);
    yPos += 5;
    doc.text(`${c.fraccion} Emilia ${c.manzana}`, 20, yPos);
    yPos += 5;

    c.ventas.forEach((v: any) => {
      doc.text(`${v.manzana}  ${v.lote}  ${v.cliente}`, 25, yPos);
      doc.text(`${v.cuota}`, 100, yPos);
      doc.text(`${v.porcentaje}`, 120, yPos);
      doc.text(formatCurrency(v.importe), 140, yPos);
      doc.text(`${v.fechaPago}`, 170, yPos);
      doc.text(formatCurrency(v.comision), 190, yPos);
      yPos += 5;
    });

    yPos += 3;
    doc.setFont("helvetica", "bold");
    doc.text(`Total Fracción:`, 140, yPos);
    doc.text(formatCurrency(c.totalFraccion), 190, yPos);
    yPos += 5;
    doc.text(`Total Vendedor:`, 140, yPos);
    doc.text(formatCurrency(c.totalVendedor), 190, yPos);
    yPos += 5;
    doc.text(`Total general:`, 140, yPos);
    doc.text(formatCurrency(c.totalGeneral), 190, yPos);
    yPos += 10;
    doc.setFont("helvetica", "normal");
  });

  // Resumen final (Neto a rendir, deducciones, totales, fecha y firma)
  // Calcular totales agregados
  const totalGeneral = (datos.comisiones || []).reduce(
    (s: number, c: any) => s + (Number(c.totalGeneral) || 0),
    0
  );

  // Permitir que el caller pase un porcentaje de IVA aplicado a las comisiones
  const ivaPorcentaje =
    typeof datos.ivaPorcentaje === "number"
      ? datos.ivaPorcentaje
      : typeof datos.ivaPorcentaje === "string"
      ? parseFloat(datos.ivaPorcentaje)
      : 0.05; // default 5%

  const ivaPorComision = Math.round(totalGeneral * (ivaPorcentaje || 0));

  const resolucionMonto = Number(datos.resolucionMonto || 0);

  const totalDeducciones = ivaPorComision + (resolucionMonto || 0);
  const netoARendir = totalGeneral - totalDeducciones;

  // Posicionar el bloque de resumen, crear nueva página si es necesario
  if (yPos > 230) {
    doc.addPage();
    yPos = 20;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("RESUMEN", 20, yPos);
  yPos += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Neto a rendir: ${formatCurrency(netoARendir)}`, 20, yPos);
  yPos += 6;

  doc.text("Deducciones legales:", 20, yPos);
  yPos += 6;
  doc.text(
    `- IVA por comisión (${(ivaPorcentaje * 100).toFixed(
      2
    )}%): ${formatCurrency(ivaPorComision)}`,
    25,
    yPos
  );
  yPos += 6;

  if (resolucionMonto) {
    doc.text(
      `- Resolución Nro.: ${datos.resolucionNumero || "-"}  ${formatCurrency(
        resolucionMonto
      )}`,
      25,
      yPos
    );
    yPos += 6;
  } else if (datos.resolucionNumero) {
    // mostrar número de resolución aunque no haya monto asociado
    doc.text(`- Resolución Nro.: ${datos.resolucionNumero}`, 25, yPos);
    yPos += 6;
  }

  doc.setFont("helvetica", "bold");
  doc.text(`Total deducciones: ${formatCurrency(totalDeducciones)}`, 20, yPos);
  yPos += 8;

  doc.text(`Total general: ${formatCurrency(totalGeneral)}`, 20, yPos);
  yPos += 12;

  // Fecha del reporte
  const fechaReporte = datos.fechaReporte || format(new Date(), "dd/MM/yyyy");
  doc.setFont("helvetica", "normal");
  doc.text(`Fecha del reporte: ${fechaReporte}`, 20, yPos);
  yPos += 14;

  // Línea de firma "Recibí conforme"
  doc.line(20, yPos, 120, yPos);
  yPos += 4;
  doc.text("Recibí conforme", 28, yPos);
  yPos += 6;

  addFooter(doc);
  doc.save(`Liquidacion_Comision_${datos.fechaDesde}_${datos.fechaHasta}.pdf`);
}

// Generar Registro de Lotes por Cliente
export function generarRegistroLotes(datos: any) {
  const doc = new jsPDF();

  let yPos = addHeader(doc, "Registro de Lotes por Cliente");

  doc.setFontSize(10);
  doc.text(`Fracción: ${datos.fraccion}`, 20, yPos);
  yPos += 6;
  doc.text(`Manzana: ${datos.manzana}  Lote: ${datos.lote}`, 20, yPos);
  yPos += 6;
  doc.text(`Cliente: ${datos.cliente}`, 20, yPos);
  yPos += 10;

  autoTable(doc, {
    startY: yPos,
    head: [
      ["Fecha", "Cobrador", "Cuota", "Importe", "Interés", "Total", "Saldo"],
    ],
    body: datos.pagos.map((p: any) => [
      p.fecha,
      p.cobrador,
      p.cuota,
      formatCurrency(p.importe),
      formatCurrency(p.interes),
      formatCurrency(p.total),
      formatCurrency(p.saldo),
    ]),
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 9 },
  });

  addFooter(doc);
  doc.save(`Registro_Lotes_${datos.cliente}.pdf`);
}

// Generar Listado de Clientes para Reclamo
export function generarListadoReclamo(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = addHeader(doc, "Listado de Clientes para Reclamo");

  doc.setFontSize(10);
  doc.text(`Fracción: ${datos.fraccion} ${datos.nombreFraccion}`, 20, yPos);
  doc.text(`Vencidos Hasta el: ${datos.fechaCorte}`, 240, yPos);
  yPos += 10;

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Manzana, Lote y Titular",
        "Dirección",
        "Teléfono",
        "Vto Ult Pago",
        "Fec. Ult Pago",
        "Ult Pagada",
        "Ult Atras",
        "Atraso",
        "Importe Cuotas+Iva",
        "Total Pagado",
        "Intereses +Iva",
        "Total Deuda",
        "Observación",
      ],
    ],
    body: datos.clientes.map((c: any) => [
      `${c.manzana}, ${c.lote}\n${c.cliente}`,
      c.direccion,
      c.telefono,
      c.vtoUltPago,
      c.fecUltPago,
      c.ultPagada,
      c.ultAtras,
      c.atraso,
      formatCurrency(c.importeCuotas),
      formatCurrency(c.totalPagado),
      formatCurrency(c.intereses),
      formatCurrency(c.totalDeuda),
      c.observacion,
    ]),
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 6 },
  });

  addFooter(doc);
  doc.save(`Listado_Reclamo_${datos.fecha}.pdf`);
}

// Generar Consulta de Transferencias
export function generarConsultaTransferencias(datos: any) {
  const doc = new jsPDF();

  let yPos = addHeader(doc, "Consulta de Transferencias");

  doc.setFontSize(10);
  doc.text(`Desde: ${datos.fechaDesde || "-"}`, 20, yPos);
  doc.text(`Hasta: ${datos.fechaHasta || "-"}`, 120, yPos);
  yPos += 10;

  const rows = (datos.transferencias || []).map((t: any) => [
    format(new Date(t.fecha), "dd/MM/yyyy"),
    t.cuentaOrigen || "-",
    t.cuentaDestino || "-",
    t.cliente || "-",
    t.concepto || "-",
    formatCurrency(t.monto || 0),
    t.referencia || "-",
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Fecha",
        "Cuenta Origen",
        "Cuenta Destino",
        "Cliente",
        "Concepto",
        "Monto",
        "Referencia",
      ],
    ],
    body: rows,
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 9 },
    columnStyles: { 5: { halign: "right" } },
  });

  // Total
  const total = (datos.transferencias || []).reduce(
    (s: number, t: any) => s + (t.monto || 0),
    0
  );
  const lastY = (doc as any).lastAutoTable
    ? (doc as any).lastAutoTable.finalY + 8
    : yPos + 8;
  doc.setFont("helvetica", "bold");
  doc.text(`Total transferencias: ${formatCurrency(total)}`, 20, lastY);

  addFooter(doc);
  doc.save(
    `Consulta_Transferencias_${datos.fechaDesde || "-"}_${
      datos.fechaHasta || "-"
    }.pdf`
  );
}

// Generar Reporte de Saldo por Fracción (mes actual) — detalla por lote cuánto cobrar y rango de cuotas no cobradas
export function generarReporteSaldoPorFraccion(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = addHeader(
    doc,
    `Reporte de Saldo - Fracción ${datos.fraccion || "-"}`
  );

  doc.setFontSize(10);
  doc.text(`Mes: ${datos.mes || format(new Date(), "MM/yyyy")}`, 20, yPos);
  yPos += 8;

  const body = (datos.lotes || []).map((l: any) => {
    const estado = (
      l.estado || (l.cliente ? "Vendido" : "No vendido")
    ).toString();
    const isNoVendido = estado.toLowerCase() === "no vendido";

    return [
      l.manzana || "-",
      l.lote || "-",
      estado,
      // Mostrar cliente sólo si está vendido
      isNoVendido ? "-" : l.cliente || "-",
      // montoARecaudar se usa tanto para vendidos (deuda) como para no vendidos (valor total)
      formatCurrency(l.montoARecaudar || 0),
      // Rango de cuotas si está vendido
      isNoVendido ? "-" : l.cuotasVencidasRango || "-",
      // Detalle de cuotas sólo si está vendido
      isNoVendido
        ? "-"
        : (l.cuotasDetalle || [])
            .map(
              (q: any) => `${q.numero} (${q.mes}) ${formatCurrency(q.importe)}`
            )
            .join("\n"),
    ];
  });

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Manzana",
        "Lote",
        "Estado",
        "Cliente",
        "Monto a recaudar",
        "Rango cuotas vencidas",
        "Detalle cuotas",
      ],
    ],
    body,
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 8 },
    columnStyles: { 4: { halign: "right" } },
  });

  const total = (datos.lotes || []).reduce(
    (s: number, l: any) => s + (l.montoARecaudar || 0),
    0
  );
  const finalY = (doc as any).lastAutoTable
    ? (doc as any).lastAutoTable.finalY + 8
    : yPos + 8;
  doc.setFont("helvetica", "bold");
  doc.text(`Total a recaudar fracción: ${formatCurrency(total)}`, 20, finalY);

  addFooter(doc);
  doc.save(
    `Saldo_Fraccion_${(datos.fraccion || "sinNombre").replace(/\s+/g, "_")}_${
      datos.mes || "-"
    }.pdf`
  );
}

// Generar cuadro comparativo: cobranza ideal vs cobranza real
export function generarComparativoCobranza(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = addHeader(
    doc,
    `Comparativo Cobranza - Fracción ${datos.fraccion || "-"}`
  );

  doc.setFontSize(10);
  doc.text(`Mes: ${datos.mes || format(new Date(), "MM/yyyy")}`, 20, yPos);
  yPos += 8;

  const body = (datos.filas || []).map((f: any) => {
    const detalleIdeal = (f.detalleIdeal || [])
      .map((d: any) => `${d.numero}(${d.mes}) ${formatCurrency(d.importe)}`)
      .join("\n");
    const detalleReal = (f.detalleReal || [])
      .map((d: any) => `${d.numero}(${d.mes}) ${formatCurrency(d.importe)}`)
      .join("\n");

    const diferencia =
      (Number(f.cobranzaReal || 0) - Number(f.cobranzaIdeal || 0)) * -1;

    return [
      f.manzana || "-",
      f.lote || "-",
      f.cliente || "-",
      formatCurrency(f.cobranzaIdeal || 0),
      formatCurrency(f.cobranzaReal || 0),
      formatCurrency(diferencia),
      f.cuotasNoCobradas || "-",
      detalleIdeal + (detalleReal ? "\n--- Real: \n" + detalleReal : ""),
    ];
  });

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Manzana",
        "Lote",
        "Cliente",
        "Cobranza Ideal",
        "Cobranza Real",
        "Diferencia",
        "Rango cuotas no cobradas",
        "Detalle",
      ],
    ],
    body,
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 8 },
    columnStyles: {
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
    },
  });

  const totalIdeal = (datos.filas || []).reduce(
    (s: number, f: any) => s + (f.cobranzaIdeal || 0),
    0
  );
  const totalReal = (datos.filas || []).reduce(
    (s: number, f: any) => s + (f.cobranzaReal || 0),
    0
  );
  const finalY = (doc as any).lastAutoTable
    ? (doc as any).lastAutoTable.finalY + 8
    : yPos + 8;

  doc.setFont("helvetica", "bold");
  doc.text(`Total cobranza ideal: ${formatCurrency(totalIdeal)}`, 20, finalY);
  doc.text(`Total cobranza real: ${formatCurrency(totalReal)}`, 120, finalY);
  doc.text(
    `Diferencia: ${formatCurrency(totalIdeal - totalReal)}`,
    220,
    finalY
  );

  addFooter(doc);
  doc.save(
    `Comparativo_Cobranza_${(datos.fraccion || "sinNombre").replace(
      /\s+/g,
      "_"
    )}_${datos.mes || "-"}.pdf`
  );
}
