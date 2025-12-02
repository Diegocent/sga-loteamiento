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

// Importar logo
import logoImage from "@/assets/logo.png";

// Función para convertir imagen a base64
function getLogoBase64(): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } else {
        reject(new Error("No se pudo crear contexto del canvas"));
      }
    };
    img.onerror = () => resolve(""); // Si falla, retornar string vacío
    try {
      img.src = logoImage;
    } catch {
      resolve("");
    }
  });
}

// Función para agregar el logo y header
async function addHeader(doc: jsPDF, titulo: string) {
  let yPos = 10;
  
  // Intentar agregar logo si está disponible
  try {
    const logoBase64 = await getLogoBase64();
    if (logoBase64) {
      doc.addImage(logoBase64, 'PNG', 20, yPos, 30, 30);
      yPos = 45;
    } else {
      throw new Error("No logo available");
    }
  } catch (error) {
    // Fallback: usar placeholder con inicial
    doc.setFillColor(COLORS.primary);
    doc.rect(20, yPos, 30, 30, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text("S", 28, yPos + 20);
    yPos = 45;
  }

  // Información de la empresa
  doc.setTextColor(COLORS.text);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(EMPRESA.nombre, 55, yPos);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(EMPRESA.direccion, 55, yPos + 7);
  doc.text(`${EMPRESA.telefono}     ${EMPRESA.fax}`, 55, yPos + 12);
  doc.text(EMPRESA.ciudad, 55, yPos + 17);

  // Título del documento
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(titulo, doc.internal.pageSize.getWidth() / 2, yPos + 25, {
    align: "center",
  });

  return yPos + 35; // Retorna la posición Y donde continuar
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
export async function generarContratoVenta(datosVenta: any) {
  const doc = new jsPDF();

  let yPos = await addHeader(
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

// Generar Consulta de transferencias
export async function generarConsultaTransferencias(datos: any) {
  const doc = new jsPDF();
  let yPos = await addHeader(doc, "Consulta de Transferencias");

  doc.setFontSize(10);
  doc.text(
    `Fecha: ${datos.fecha || format(new Date(), "dd/MM/yyyy")}`,
    20,
    yPos
  );
  yPos += 8;

  const tableData = (datos.transferencias || []).map((t: any, i: number) => [
    (i + 1).toString(),
    t.fecha,
    t.origen,
    t.destino,
    formatCurrency(t.monto),
    t.referencia || "",
    t.usuario || "",
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      ["N°", "Fecha", "Origen", "Destino", "Monto", "Referencia", "Usuario"],
    ],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 9 },
  });

  addFooter(doc);
  doc.save(
    `Consulta_Transferencias_${
      datos.fecha || format(new Date(), "ddMMyyyy")
    }.pdf`
  );
}

// Generar reporte: Saldo por Fracción
export async function generarReporteSaldoPorFraccion(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = await addHeader(doc, "Saldo por Fracción");

  doc.setFontSize(10);
  doc.text(`Fracción: ${datos.fraccion || "-"}`, 20, yPos);
  doc.text(
    `Corte: ${datos.fechaCorte || format(new Date(), "dd/MM/yyyy")}`,
    120,
    yPos
  );
  yPos += 8;

  const body = (datos.lotes || []).map((l: any, idx: number) => {
    const isSold = l.estado && l.estado.toLowerCase().includes("vend");
    return [
      (idx + 1).toString(),
      l.manzana || "-",
      l.lote || "-",
      l.estado || "-",
      isSold ? l.cliente || "-" : "-",
      isSold ? l.cuotasNoPagadas || "-" : "-",
      formatCurrency(l.montoARecaudar || l.precioTotal || 0),
    ];
  });

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "N°",
        "Manzana",
        "Lote",
        "Estado",
        "Cliente",
        "Cuotas no cobradas",
        "Monto a recaudar",
      ],
    ],
    body,
    theme: "grid",
    headStyles: { fillColor: COLORS.primary, fontSize: 9 },
    styles: { fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 25 },
      2: { cellWidth: 25 },
      3: { cellWidth: 30 },
      4: { cellWidth: 60 },
      5: { cellWidth: 50 },
      6: { cellWidth: 35, halign: "right" },
    },
  });

  // Totales
  const total = (datos.lotes || []).reduce(
    (s: number, l: any) =>
      s + (Number(l.montoARecaudar || l.precioTotal || 0) || 0),
    0
  );
  const finalY = (doc as any).lastAutoTable
    ? (doc as any).lastAutoTable.finalY || 20
    : 20;
  doc.setFont("helvetica", "bold");
  doc.text(
    `Total a recaudar: ${formatCurrency(total)}`,
    doc.internal.pageSize.getWidth() - 90,
    finalY + 10
  );

  addFooter(doc);
  doc.save(
    `Saldo_Fraccion_${(datos.fraccion || "fraccion")
      .toString()
      .replace(/\s+/g, "_")}_${format(
      new Date(datos.fechaCorte || new Date()),
      "ddMMyyyy"
    )}.pdf`
  );
}

// Generar comparativo: cobranza ideal vs cobranza real
export async function generarComparativoCobranza(datos: any) {
  const doc = new jsPDF();

  let yPos = await addHeader(doc, "Comparativo de Cobranzas (Ideal vs Real)");

  doc.setFontSize(10);
  doc.text(`Desde: ${datos.desde || "-"}`, 20, yPos);
  doc.text(`Hasta: ${datos.hasta || "-"}`, 120, yPos);
  yPos += 8;

  const rows = (datos.comparativo || []).map((r: any) => {
    const diff = (r.cobranzaReal || 0) - (r.cobranzaIdeal || 0);
    return [
      r.mes,
      formatCurrency(r.cobranzaIdeal || 0),
      formatCurrency(r.cobranzaReal || 0),
      formatCurrency(diff),
    ];
  });

  autoTable(doc, {
    startY: yPos,
    head: [["Mes", "Cobranza Ideal", "Cobranza Real", "Diferencia"]],
    body: rows,
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 9 },
    columnStyles: {
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
    },
  });

  // Totales y porcentaje
  const totalIdeal = (datos.comparativo || []).reduce(
    (s: number, r: any) => s + (r.cobranzaIdeal || 0),
    0
  );
  const totalReal = (datos.comparativo || []).reduce(
    (s: number, r: any) => s + (r.cobranzaReal || 0),
    0
  );
  const totalDiff = totalReal - totalIdeal;

  const finalY2 = (doc as any).lastAutoTable
    ? (doc as any).lastAutoTable.finalY || yPos
    : yPos;
  doc.setFont("helvetica", "bold");
  doc.text(`Total Ideal: ${formatCurrency(totalIdeal)}`, 20, finalY2 + 10);
  doc.text(`Total Real: ${formatCurrency(totalReal)}`, 80, finalY2 + 10);
  doc.text(`Diferencia: ${formatCurrency(totalDiff)}`, 150, finalY2 + 10);

  addFooter(doc);
  doc.save(`Comparativo_Cobranza_${format(new Date(), "ddMMyyyy")}.pdf`);
}

// Generar Estado de Cuenta
export async function generarEstadoCuenta(datos: any) {
  const doc = new jsPDF();

  let yPos = await addHeader(doc, "Estado de cuenta");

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

  // Agregar totales
  const finalY = (doc as any).lastAutoTable?.finalY || yPos + 20;
  let totalY = finalY + 10;
  
  // Calcular totales
  const totales = {
    totalImporte: datos.cuotas.reduce((sum: number, c: any) => sum + (c.importe || 0), 0),
    totalInteres: datos.cuotas.reduce((sum: number, c: any) => sum + (c.interes || 0), 0),
    totalDescuento: datos.cuotas.reduce((sum: number, c: any) => sum + (c.descuento || 0), 0),
    totalCuotas: datos.cuotas.reduce((sum: number, c: any) => sum + (c.total || 0), 0),
    totalPagado: datos.cuotas.filter((c: any) => c.fechaPago).reduce((sum: number, c: any) => sum + (c.total || 0), 0),
    totalAdeudado: datos.cuotas.filter((c: any) => !c.fechaPago).reduce((sum: number, c: any) => sum + (c.saldo || c.total || 0), 0)
  };

  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("RESUMEN:", 20, totalY);
  totalY += 6;
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Total Importe: ${formatCurrency(totales.totalImporte)}`, 25, totalY);
  totalY += 5;
  doc.text(`Total Interés: ${formatCurrency(totales.totalInteres)}`, 25, totalY);
  totalY += 5;
  doc.text(`Total Descuento: ${formatCurrency(totales.totalDescuento)}`, 25, totalY);
  totalY += 5;
  doc.setFont("helvetica", "bold");
  doc.text(`Total Cuotas: ${formatCurrency(totales.totalCuotas)}`, 25, totalY);
  totalY += 5;
  doc.text(`Total Pagado: ${formatCurrency(totales.totalPagado)}`, 25, totalY);
  totalY += 5;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(200, 0, 0);
  doc.text(`Total Adeudado: ${formatCurrency(totales.totalAdeudado)}`, 25, totalY);
  doc.setTextColor(COLORS.text);

  addFooter(doc);
  doc.save(`Estado_Cuenta_${datos.cliente.nombre.replace(/\s+/g, '_')}.pdf`);
}

// Generar Planilla de Caja
export async function generarPlanillaCaja(cierre: CierreCaja, cobranzas: Pago[]) {
  const doc = new jsPDF("landscape");

  let yPos = await addHeader(doc, "Planilla de Caja");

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
  const tableData = cobranzas.map((pago, index) => [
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
export async function generarClientesAtrasados(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = await addHeader(doc, "Informe de Clientes Atrasados");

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
    body: datos.map((c: any) => [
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
export async function generarLiquidacionComision(datos: any) {
  const doc = new jsPDF();

  let yPos = await addHeader(doc, "Liquidación de Comisión por Vendedor");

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

  addFooter(doc);
  doc.save(`Liquidacion_Comision_${datos.fechaDesde}_${datos.fechaHasta}.pdf`);
}

// Generar Registro de Lotes por Cliente
export async function generarRegistroLotes(datos: any) {
  const doc = new jsPDF();

  let yPos = await addHeader(doc, "Registro de Lotes por Cliente");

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
export async function generarListadoReclamo(datos: any) {
  const doc = new jsPDF("landscape");

  let yPos = await addHeader(doc, "Listado de Clientes para Reclamo");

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
    body: datos.reclamos.map((c: any) => [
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

// Generar reporte: Ventas por Período
export async function generarVentasPeriodo(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Reporte de Ventas por Período");

  doc.setFontSize(10);
  doc.text(`Período: ${datos.fechaDesde} al ${datos.fechaHasta}`, 20, yPos);
  yPos += 10;

  const tableData = (datos.ventas || []).map((v: any) => [
    v.fecha,
    v.numeroVenta,
    v.fraccion,
    `${v.manzana}-${v.lote}`,
    v.cliente,
    v.vendedor,
    formatCurrency(v.precio),
    formatCurrency(v.descuento),
    formatCurrency(v.iva),
    formatCurrency(v.precioNeto),
    v.cantidadCuotas.toString(),
    v.formaPago,
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Fecha",
        "N° Venta",
        "Fracción",
        "M-L",
        "Cliente",
        "Vendedor",
        "Precio",
        "Descuento",
        "IVA",
        "Precio Neto",
        "Cuotas",
        "Forma Pago",
      ],
    ],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 8 },
  });

  // Totales
  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text("Resumen:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  doc.text(`Total Ventas: ${datos.resumen?.totalVentas || 0}`, 20, finalY + 18);
  doc.text(
    `Monto Total: ${formatCurrency(datos.resumen?.totalMonto || 0)}`,
    20,
    finalY + 26
  );
  doc.text(
    `Total Cuotas: ${datos.resumen?.totalCuotas || 0}`,
    20,
    finalY + 34
  );

  addFooter(doc);
  doc.save(`Ventas_Periodo_${datos.fechaDesde}_${datos.fechaHasta}.pdf`);
}

// Generar reporte: Cobranzas por Período
export async function generarCobranzasPeriodo(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Reporte de Cobranzas por Período");

  doc.setFontSize(10);
  doc.text(`Período: ${datos.fechaDesde} al ${datos.fechaHasta}`, 20, yPos);
  yPos += 10;

  const tableData = (datos.cobranzas || []).map((c: any) => [
    c.fecha,
    c.numeroRecibo,
    c.fraccion,
    `${c.manzana}-${c.lote}`,
    c.cliente,
    c.cuota.toString(),
    formatCurrency(c.capital),
    formatCurrency(c.interes),
    formatCurrency(c.iva),
    formatCurrency(c.total),
    c.estado,
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Fecha",
        "N° Recibo",
        "Fracción",
        "M-L",
        "Cliente",
        "Cuota",
        "Capital",
        "Interés",
        "IVA",
        "Total",
        "Estado",
      ],
    ],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 8 },
  });

  // Totales
  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text("Resumen:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Total Cobranzas: ${datos.resumen?.totalCobranzas || 0}`,
    20,
    finalY + 18
  );
  doc.text(
    `Total Cobrado: ${formatCurrency(datos.resumen?.totalCobrado || 0)}`,
    20,
    finalY + 26
  );
  doc.text(
    `Total Capital: ${formatCurrency(datos.resumen?.totalCapital || 0)}`,
    100,
    finalY + 18
  );
  doc.text(
    `Total Interés: ${formatCurrency(datos.resumen?.totalInteres || 0)}`,
    100,
    finalY + 26
  );
  doc.text(
    `Total IVA: ${formatCurrency(datos.resumen?.totalIva || 0)}`,
    100,
    finalY + 34
  );

  addFooter(doc);
  doc.save(
    `Cobranzas_Periodo_${datos.fechaDesde}_${datos.fechaHasta}.pdf`
  );
}

// Generar reporte: Lotes Disponibles
export async function generarLotesDisponibles(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Reporte de Lotes Disponibles");

  doc.setFontSize(10);
  doc.text(
    `Fecha: ${format(new Date(), "dd/MM/yyyy")}`,
    20,
    yPos
  );
  yPos += 10;

  const tableData = (datos.lotes || []).map((l: any) => [
    l.fraccion,
    l.manzana,
    l.lote,
    `${l.superficie} m²`,
    formatCurrency(l.precio),
    l.estado,
    l.observaciones || "",
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      ["Fracción", "Manzana", "Lote", "Superficie", "Precio", "Estado", "Observaciones"],
    ],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 8 },
  });

  // Totales
  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text("Resumen:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Total Lotes: ${datos.resumen?.totalLotes || 0}`,
    20,
    finalY + 18
  );
  doc.text(
    `Superficie Total: ${datos.resumen?.totalSuperficie || 0} m²`,
    20,
    finalY + 26
  );
  doc.text(
    `Valor Total: ${formatCurrency(datos.resumen?.valorTotal || 0)}`,
    20,
    finalY + 34
  );

  addFooter(doc);
  doc.save(`Lotes_Disponibles_${format(new Date(), "ddMMyyyy")}.pdf`);
}

// Actualizar Consulta Transferencias para usar formato del backend
export async function generarConsultaTransferencias(datos: any) {
  const doc = new jsPDF("landscape");
  let yPos = await addHeader(doc, "Consulta de Transferencias");

  doc.setFontSize(10);
  if (datos.fechaDesde && datos.fechaHasta) {
    doc.text(`Período: ${datos.fechaDesde} al ${datos.fechaHasta}`, 20, yPos);
  } else {
    doc.text(`Fecha: ${format(new Date(), "dd/MM/yyyy")}`, 20, yPos);
  }
  yPos += 10;

  const tableData = (datos.transferencias || []).map((t: any) => [
    t.fecha,
    t.numeroVenta,
    t.fraccion,
    `${t.manzana}-${t.lote}`,
    t.clienteAnterior || "-",
    t.clienteActual,
    formatCurrency(t.precio),
    t.estado,
    t.transferencias?.toString() || "0",
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Fecha",
        "N° Venta",
        "Fracción",
        "M-L",
        "Cliente Anterior",
        "Cliente Actual",
        "Precio",
        "Estado",
        "Transferencias",
      ],
    ],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: COLORS.primary },
    styles: { fontSize: 8 },
  });

  // Resumen
  const finalY = (doc as any).lastAutoTable.finalY || yPos + 50;
  doc.setFont("helvetica", "bold");
  doc.text("Resumen:", 20, finalY + 10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Total Transferencias: ${datos.resumen?.totalTransferencias || 0}`,
    20,
    finalY + 18
  );

  addFooter(doc);
  doc.save(
    `Consulta_Transferencias_${format(new Date(), "ddMMyyyy")}.pdf`
  );
}
