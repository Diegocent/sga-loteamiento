// Contrato por defecto basado en el formato del sistema legacy

export const CONTRATO_DEFAULT_CREDITO = {
  tipo: "credito",
  parteGeneral: `<h1 style="text-align: center; font-weight: bold; font-size: 18px; margin-bottom: 15px;">CONTRATO DE COMPRAVENTA Nº {numero_contrato}</h1>
<p style="font-weight: bold; margin-bottom: 10px;">FRACCIÓN {fraccion_nombre}.- MANZANA: {manzana_numero} LOTE {lote_numero} CTA.CTE.CTRAL.{cuenta_catastral}</p>
<p style="font-weight: bold; margin-bottom: 10px;">SUPERFICIE: {superficie}. LIMITES Y LINDEROS: {limites_linderos}</p>
<p style="font-weight: bold; margin-bottom: 15px;">COMPRADOR: {cliente_nombre} {cliente_apellido}.</p>
<p>En la Ciudad de Asunción, a los {dia} días del mes de {mes} de {anio}, entre el Sr. {vendedor_nombre}, con C.I.N°{vendedor_ci}. {vendedor_profesion} y Empresario, {vendedor_estado_civil}, separando de bienes, en adelante EL VENDEDOR, domiciliado en {vendedor_direccion}, por una parte; y por la otra, {El/La} Sr(a). {cliente_nombre} {cliente_apellido}, C.I.N° {cliente_ci}, {cliente_estado_civil}, en adelante EL COMPRADOR, domiciliado en {cliente_direccion}, Teléfono: {cliente_telefono}, convienen en suscribir el presente contrato de compraventa de terreno, sujeto a las siguientes cláusulas.</p>`,
  clausulas: [
    {
      id: "1",
      titulo: "PRIMERA:",
      contenido: `EL VENDEDOR vende AL COMPRADOR un lote baldío individualizado como LOTE Nº {lote_numero} de la MANZANA {manzana_numero} de la FRACCIÓN {fraccion_nombre}, con CTA.CTE.CTRAL. {cuenta_catastral} que se desprende de la FINCA MADRE Nº {finca_madre}, DISTRITO DE {distrito} aprobado como Loteamiento por Resolución Nº {resolucion_municipal} de la Municipalidad de {distrito} en fecha {fecha_resolucion}. La superficie, límites y linderos constan especificados en el acápite de este contrato y en el plano de loteamiento que el comprador tiene a la vista.`,
      orden: 1
    },
    {
      id: "2",
      titulo: "SEGUNDA:",
      contenido: `La venta se realiza por la suma de {precio_letras}. Quedando así. Que EL COMPRADOR deberá abonar al VENDEDOR en la siguiente forma: al contado en la fecha el {porcentaje_enganche}% equivalente a {enganche_letras}; y el saldo de {saldo_letras}, en {cantidad_cuotas} Cuotas mensuales de {cuota_letras} cada una.`,
      orden: 2
    },
    {
      id: "3",
      titulo: "TERCERA:",
      contenido: `Los pagos deben hacerse y/o recibirse hasta el 10 de cada mes, por medio de transferencia bancaria a la cuenta del vendedor cuyos datos bancarios serán proporcionados al comprador para el depósito, o en las oficinas de SERINMSA INMOBILIARIA, En Alberdi 678 c/ Haedo – Asunción. Empresa que es designada por el vendedor como ADMINISTRADORA, de la fracción. Los pagos deberán constar en facturas oficiales de la empresa.`,
      orden: 3
    },
    {
      id: "4",
      titulo: "CUARTA:",
      contenido: `El mero vencimiento del plazo fijado en la cláusula tercera, constituirá en mora al comprador, sin necesidad de requerimiento judicial o extrajudicial alguno y los gastos de cobranza y gestión de cobro de cuotas atrasadas serán por cuenta exclusiva del comprador. Las cuotas no pagadas a su vencimiento tendrán un reajuste del 3% por cada mes de atraso.`,
      orden: 4
    },
    {
      id: "5",
      titulo: "QUINTA:",
      contenido: `La falta de pago de las cuotas, consecutivas o no, conforme a la ley de loteamiento produciría la rescisión del presente contrato, de pleno derecho, con pérdida de las cuotas ya abonadas y de las mejoras introducidas por el vendedor y/o SERINMSA a la tramitación del loteo y por el levantamiento de la inscripción de este contrato en las instituciones correspondientes.`,
      orden: 5
    },
    {
      id: "6",
      titulo: "SEXTA:",
      contenido: `Si el contrato se rescindiere por falta de pago, las mejoras introducidas por el comprador serán de su propiedad, y podrá retirarlas en un plazo no mayor a 30 días, de haber recibido el aviso de rescisión, o en su defecto, del último aviso que se publicare en un diario de la Capital. Vencido dicho plazo, la Administradora o el vendedor quedan autorizados a hacer uso de las mejoras. Los materiales serán tasados y serán entregados al vendedor a disposición del comprador. Si este no los retira en ese plazo, la Administradora y el vendedor quedan liberados de toda responsabilidad.`,
      orden: 6
    },
    {
      id: "7",
      titulo: "SÉPTIMA:",
      contenido: `En caso de que al levantarse las mejoras, haya riesgo de que se pierda todo el valor económico de los materiales, el lote se subastará con las mismas, y con lo producido se pagará al vendedor el saldo de la deuda y los gastos, correspondiéndole el excedente al titular de las mejoras. En la liquidación final del precio obtenido de la subasta se descontará también el monto del reajuste previsto en la cláusula 4ta. Más los gastos.`,
      orden: 7
    },
    {
      id: "8",
      titulo: "OCTAVA:",
      contenido: `El vendedor entrega en este acto al comprador la posesión del lote, y este manifiesta recibirla a satisfacción, y que ha verificado su ubicación, conforme al plano de loteamiento. Si llegare a ejecutar mejoras fuera de los límites del terreno, el hecho será de su exclusiva responsabilidad, y correrá por su cuenta eventuales gastos e indemnización. En su caso, a solo requerimiento de la Administradora o de terceros afectados, en un plazo no mayor a 60 días, de habérsele intimado a ese efecto, deberá retirar las mejoras mal ubicadas. Si no lo hiciere, la Administradora lo hará a costa del comprador, y deducirá los gastos de las cuotas abonadas.`,
      orden: 8
    },
    {
      id: "9",
      titulo: "NOVENA:",
      contenido: `El precio no incluye mejoras ni servicios. A partir de la firma de este contrato y del pago de la entrega inicial, será por cuenta del comprador el pago de los impuestos, tasas y contribuciones existentes, como los que se llegaren a crear, así como la limpieza y mantenimiento del terreno. El lote es vendido sin servicios de energía eléctrica ni agua potable. En caso que la administradora decidiera realizar limpieza o mantenimiento del terreno, por exigencia Municipal, lo hará a costa del comprador, y queda autorizada a deducir los gastos de las cuotas ya abonadas. Por indicación del departamento de Sanidad de la Municipalidad se RECOMIENDA a los compradores que, construyan un pozo ciego de hormigón impermeable de hormigón armado lo más cercano a la calle en el frente de la propiedad, para facilitar el desagüe en el futuro, cuando el pozo se haya llenado.`,
      orden: 9
    },
    {
      id: "10",
      titulo: "DÉCIMA:",
      contenido: `A requerimiento del comprador, se le otorgará la escritura traslativa de dominio, una vez abonado el 25% del precio pactado, quedando el lote hipotecado a favor del vendedor en hipoteca de primer rango por el saldo, hasta la cancelación del precio. La escribanía será designada por la Administradora y los gastos y honorarios, por transferencia, cancelación, constitución de hipoteca, serán por cuenta exclusiva del comprador. La obligación de hacer escritura pública compete al vendedor, y no a la Administradora, y toda acción al respecto, el comprador tendrá solamente contra el vendedor. La Administradora quedará liberada de toda responsabilidad, a los 60 días de habérsele entregado al comprador la orden de escrituración del lote.`,
      orden: 10
    },
    {
      id: "11",
      titulo: "UNDÉCIMA:",
      contenido: `Los derechos y acciones sobre este contrato podrán ser transferidos sólo con el consentimiento del vendedor y con intervención de la Administradora, y en sus oficinas. Así se fije, las cuotas y el impuesto inmobiliario del lote deben estar al día. El cedente deberá abonar los gastos de transferencia, del levantamiento de la inscripción y de la nueva inscripción. La Administradora ni el vendedor no tendrán responsabilidad por las declaraciones hechas por las partes en el acto de transferencia, que podrían afectar a derechos de terceros.`,
      orden: 11
    },
    {
      id: "12",
      titulo: "DUODÉCIMA:",
      contenido: `El comprador deberá comunicar a la Administradora por escrito el cambio de su domicilio. Mientras no lo haga, se considerará válido y quedará subsistente el domicilio especial fijado en este contrato. El vendedor o la Administradora comunicarán el eventual cambio de su domicilio mediante avisos publicados en un diario de la Capital. En caso de litigio judicial, las partes se someterán a la jurisdicción de los Tribunales de la Capital y renuncian expresamente a cualquier otra jurisdicción.`,
      orden: 12
    },
    {
      id: "13",
      titulo: "DÉCIMOTERCERA:",
      contenido: `La inscripción de este contrato por disposición De la Ley de Loteamientos, en la Municipalidad y en la Dirección General de los Registros Públicos, estará a cargo del vendedor o de la Administradora. Por expreso acuerdo de las partes, el levantamiento de la inscripción en las dos Instituciones, por las causas previstas en este contrato, lo realizará también el vendedor o la Administradora, mediante una comunicación por escrito, sin que se requiera para ese efecto, el consentimiento expreso del comprador. El mismo declara que habiendo aceptado libre y voluntariamente esta cláusula, de producirse el levantamiento, libera de toda responsabilidad a la Municipalidad y a la Dirección General de los Registros Públicos, sin perjuicio de los derechos que pudiera tener contra el vendedor o la Administradora, en caso de que hubiere pedido dicho levantamiento en forma indebida. Los gastos de inscripción serán por cuenta del comprador.`,
      orden: 13
    }
  ],
  parteFinal: `<p>Leídas y ratificadas las cláusulas precedentes, firman las partes en tres ejemplares del mismo tenor y efecto, y se obligan a su fiel cumplimiento, en el lugar y fecha de su otorgamiento.</p>`
};

export const CONTRATO_DEFAULT_CONTADO = {
  tipo: "contado",
  parteGeneral: `<p>En la Ciudad de Asunción, a los {dia} días del mes de {mes} de {anio}, entre:</p>
<p><strong>VENDEDOR:</strong> {vendedor_nombre}, C.I.N° {vendedor_ci}, {vendedor_profesion}, {vendedor_estado_civil}, domiciliado en {vendedor_direccion}.</p>
<p><strong>COMPRADOR:</strong> {El/La} {cliente_nombre} {cliente_apellido}, C.I.N° {cliente_ci}, {cliente_estado_civil}, domiciliado en {cliente_direccion}.</p>
<p>Teléfono: {cliente_telefono}</p>
<p>Las partes convienen en suscribir el presente contrato de compraventa bajo las siguientes cláusulas:</p>`,
  clausulas: [
    {
      id: "1",
      titulo: "PRIMERA:",
      contenido: `Por el presente contrato, {El/La} VENDEDOR(A) vende y {el/la} COMPRADOR(A) compra el lote N° {lote_numero}, Manzana {manzana_numero}, Fracción {fraccion_nombre}, derivado de la Finca Madre N° {finca_madre}, Distrito de {distrito}, aprobado por Resolución Municipal N° {resolucion_municipal} ({fecha_resolucion}), con los límites y linderos que constan en el encabezado del presente contrato y en el plano de loteamiento correspondiente.`,
      orden: 1
    },
    {
      id: "2",
      titulo: "SEGUNDA:",
      contenido: `El precio de venta es de {precio} (Guaraníes), que se pagará íntegramente al momento de la firma del presente contrato.`,
      orden: 2
    },
    {
      id: "3",
      titulo: "TERCERA:",
      contenido: `El pago se realizará mediante transferencia bancaria a cuenta del vendedor o en las oficinas de SERINMSA INMOBILIARIA, ubicadas en Alberdi 678 c/ Haedo - Asunción, designada como Administradora. El pago deberá ser registrado con factura oficial.`,
      orden: 3
    },
    {
      id: "4",
      titulo: "CUARTA:",
      contenido: `{El/La} vendedor(a) otorga la posesión del lote a {el/la} comprador(a), quien confirma que el mismo se encuentra ubicado según el plano de loteamiento. {El/La} comprador(a) será el único responsable de las mejoras que realice fuera de los límites del lote, incluyendo los costos e indemnizaciones correspondientes.`,
      orden: 4
    },
    {
      id: "5",
      titulo: "QUINTA:",
      contenido: `El precio de venta no incluye mejoras ni servicios. Desde la firma del contrato, {el/la} comprador(a) será responsable de todos los impuestos, tasas y contribuciones existentes o futuros, así como de la limpieza y mantenimiento del lote. El lote se vende sin servicios de electricidad ni agua potable.`,
      orden: 5
    },
    {
      id: "6",
      titulo: "SEXTA:",
      contenido: `La escritura traslativa de dominio se otorgará a solicitud del comprador, una vez pagado el precio total. El notario será elegido por la Administradora, y todos los costos y honorarios relacionados con la transferencia serán exclusivamente responsabilidad del comprador. El vendedor, no la Administradora, está obligado a ejecutar la escritura pública.`,
      orden: 6
    },
    {
      id: "7",
      titulo: "SÉPTIMA:",
      contenido: `{El/La} comprador(a) debe informar por escrito a la Administradora de cualquier cambio de domicilio. En caso de disputas judiciales, las partes acuerdan someterse a la jurisdicción de los Tribunales de la Capital y renuncian expresamente a cualquier otra jurisdicción.`,
      orden: 7
    },
    {
      id: "8",
      titulo: "OCTAVA:",
      contenido: `El registro de este contrato en la Municipalidad y la Dirección General de Registros Públicos, según la Ley de Loteamiento, es responsabilidad del vendedor o la Administradora. Los costos de registro serán a cargo del comprador.`,
      orden: 8
    }
  ],
  parteFinal: `<p>Leídas y ratificadas las cláusulas precedentes, firman las partes en tres ejemplares del mismo tenor y efecto, y se obligan a su fiel cumplimiento, en el lugar y fecha de su otorgamiento.</p>`
};

