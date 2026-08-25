/**
 * IVA sobre líneas con regla 70/30 (30 % gravada con IVA incluido en el precio).
 * 5 %: IVA = G / 21. 10 %: IVA = G / 11. Otros %: G × (pct/100).
 */
export function ivaDesdeMontoLinea70_30(montoTotal: number, ivaPorcentaje: number): number {
  const m = Number(montoTotal)
  if (!Number.isFinite(m) || m <= 0) return 0
  const G = m * 0.3
  const pct = Math.round(Number(ivaPorcentaje) || 5)
  if (pct === 5) return G / 21
  if (pct === 10) return G / 11
  return G * (pct / 100)
}

/** IVA 10 % sobre interés moratorio (se suma al cobrar). Único caso: interés / 10. */
export function ivaDesdeInteresMoratorio(interes: number): number {
  const i = Number(interes)
  if (!Number.isFinite(i) || i <= 0) return 0
  return i / 10
}

/**
 * Monto que se cobraría por un grupo de cuotas SIN ningún descuento de capital/interés (pero SÍ
 * con `otros_cargos`, que es un cargo extra, no un descuento).
 *
 * Un descuento (`descuento_capital`/`descuento_interes`) **condona** deuda, no la posterga: las
 * cuotas quedan igual de "saldadas" con o sin descuento. Por eso el "nuevo saldo" de la operación
 * (deuda pendiente del resto de cuotas/refuerzos) debe calcularse contra este monto SIN
 * descontar, y no contra el total efectivamente cobrado (que sí refleja el descuento en el
 * efectivo recibido). De lo contrario, aplicar un descuento hacía que el saldo pendiente subiera
 * de nuevo (como si esa deuda condonada siguiera pendiente).
 */
export function totalBaseSinDescuentos(
  totales: { capital: number; interes: number; iva: number },
  otrosCargos: number,
): number {
  return (
    (Number(totales.capital) || 0) +
    (Number(totales.interes) || 0) +
    (Number(otrosCargos) || 0) +
    (Number(totales.iva) || 0)
  )
}

/** Una línea de cuota del payload de `POST /api/cobranzas/registrar-multiple`. */
export type LineaCobroParaTotal = {
  capital?: number | null
  interes?: number | null
  iva?: number | null
  otros_cargos?: number | null
  descuento_capital?: number | null
  descuento_interes?: number | null
}

/**
 * Total a cobrar de un conjunto de líneas de cuota, replicando EXACTAMENTE la lógica del backend
 * (`registrar_cobranzas_multiples` en `cobranzas.py`) para cada línea:
 * `iva_reducido = max(0, iva − IVA(descuento_interes))`, `subtotal = max(0, capital + interés +
 * otros_cargos − descuento_capital − descuento_interes)`, `línea = subtotal + iva_reducido`.
 *
 * El frontend envía este total como `total_cobrar` (un HINT que el backend usa para
 * validar/ajustar el total persistido de la cobranza). Si este cálculo no reflejara la misma
 * reducción automática de IVA por `descuento_interes` que aplica el backend, el backend terminaba
 * usando el total (más alto) enviado por el frontend, y la factura mostraba de más justo el IVA
 * que se estaba condonando (bug: total impreso Gs. 21.830.000 en vez de Gs. 21.650.000 al
 * condonar Gs. 1.800.000 de interés).
 */
export function totalCobrarLineasConDescuento(
  lineas: LineaCobroParaTotal[],
  ivaInteresActivo: boolean,
): number {
  let total = 0
  for (const l of lineas || []) {
    const capital = Number(l?.capital) || 0
    const interes = Number(l?.interes) || 0
    const otros = Number(l?.otros_cargos) || 0
    const descCapital = Number(l?.descuento_capital) || 0
    const descInteres = Number(l?.descuento_interes) || 0
    const ivaAutoDescontado = ivaInteresActivo ? ivaDesdeInteresMoratorio(descInteres) : 0
    const iva = Math.max(0, (Number(l?.iva) || 0) - ivaAutoDescontado)
    const subtotal = Math.max(0, capital + interes + otros - descCapital - descInteres)
    total += subtotal + iva
  }
  return total
}

/** Monto persistido por una cobranza (`Cobranza.to_dict()` del backend), fuente de verdad para facturar. */
export type FuenteMontoCobranza = {
  importe_cuota?: number | null
  iva_cobrado?: number | null
  interes_cobrado?: number | null
  total_cobrado?: number | null
  subtotal?: number | null
  /** Descuento aplicado SOLO al capital de la línea (no debe afectar el interés ni su IVA). */
  descuento_capital?: number | null
  /** Descuento aplicado SOLO al interés moratorio de la línea (no debe afectar el capital). */
  descuento_interes?: number | null
}

export type DesgloseFacturaCobranza = {
  /** Total realmente cobrado (capital + interés + IVA, neto de otros_cargos/descuentos si los hubo). */
  total: number
  /** 70 % del capital (con su IVA incluido); el interés NUNCA es exenta. */
  exentas: number
  /** 30 % del capital CON su IVA incluido (no la base neta sin IVA), cuando la venta factura al 5 %. */
  gravada5: number
  /**
   * 30 % del capital con su IVA incluido (si la venta factura al 10 %) + interés moratorio con
   * su IVA sumado aparte (siempre al 10 %): `interés + IVA(interés)`.
   */
  gravada10: number
  /** IVA al 5 % (solo capital, cuando la venta factura al 5 %). */
  iva5: number
  /** IVA al 10 %: capital (si la venta factura al 10 %) + interés moratorio (siempre al 10 %, aparte). */
  iva10: number
}

/**
 * Arma el desglose Exenta / Gravada 5% / Gravada 10% / IVA del ítem único de la factura de una
 * cobranza, a partir de los montos REALMENTE persistidos por el backend (`importe_cuota`,
 * `iva_cobrado`, `interes_cobrado`), en vez de recalcular un 70/30 sobre el total combinado.
 *
 * Clave: el interés moratorio tributa SIEMPRE al 10 % adicional (no forma parte del 70/30 del
 * capital, que puede facturar al 5 % o al 10 % según la venta).
 *
 * **Descuentos**: `descuento_capital` reduce SOLO el capital (Exenta/Gravada del 5% o 10% según
 * la venta) y `descuento_interes` reduce SOLO el interés (Gravada 10% del interés); nunca se
 * mezclan ni se aplican de forma proporcional entre sí.
 * - `descuento_interes` se ingresa como interés PURO (sin su IVA); el backend descuenta también,
 *   de forma automática, el 10% de IVA correspondiente a ese monto de `iva_cobrado` (ver
 *   `registrar_cobranzas_multiples` en `cobranzas.py`), así el usuario no tiene que sumar
 *   manualmente interés + su IVA. Por eso acá el IVA sobre interés se recalcula sobre el interés
 *   NETO (`interesTotal − descuentoInteresTotal`), no sobre el interés bruto.
 * - `descuento_capital` NO reduce el IVA del capital (`iva_cobrado` persistido queda intacto en
 *   esa porción), igual que antes.
 *
 * Antes de este fix, cualquier diferencia entre el bruto (capital+interés+IVA persistidos) y el
 * neto cobrado (`total_cobrado`, ya con el descuento aplicado) se corregía con un ÚNICO factor
 * proporcional aplicado por igual a Exenta, Gravada 5% y Gravada 10%. Eso hacía que un descuento
 * exclusivo de interés (p. ej. condonar 1 de 2 meses de mora) recortara también el capital
 * (Exenta/Gravada 5%) y, a la vez, no recortara lo suficiente el interés (Gravada 10%).
 *
 * Cualquier diferencia remanente no explicada por los descuentos (p. ej. `otros_cargos` o un
 * adelanto incluido en el mismo recibo) se trata como monto adicional NO gravado (se suma a
 * `exentas`) en vez de distorsionar proporcionalmente el resto del desglose.
 *
 * `gravada5`/`gravada10` se calculan directo desde `capitalConIva` (= capital + IVA persistidos,
 * que por construcción reconstruyen el total exacto de la cuota) y NO multiplicando `iva5`/`iva10`
 * por 21/11: como los montos persistidos ya vienen redondeados a guaraníes enteros, derivar la
 * gravada desde el IVA ya redondeado amplifica ese redondeo ×21/×11 (p. ej. Gs. 162.500 mostraba
 * Gs. 162.498 por una diferencia de apenas Gs. 0,1 en el IVA antes de redondear).
 */
export function desgloseFacturaDesdeCobranzas(
  fuentes: FuenteMontoCobranza[],
  pctIvaVenta: number,
  ivaInteresActivo: boolean,
): DesgloseFacturaCobranza {
  let capitalTotal = 0
  let ivaTotalPersistido = 0
  let interesTotal = 0
  let totalCobradoNeto = 0
  let descuentoCapitalTotal = 0
  let descuentoInteresTotal = 0
  for (const f of fuentes || []) {
    capitalTotal += Number(f?.importe_cuota) || 0
    ivaTotalPersistido += Number(f?.iva_cobrado) || 0
    interesTotal += Number(f?.interes_cobrado) || 0
    descuentoCapitalTotal += Number(f?.descuento_capital) || 0
    descuentoInteresTotal += Number(f?.descuento_interes) || 0
    totalCobradoNeto +=
      Number(f?.total_cobrado) || (Number(f?.subtotal) || 0) + (Number(f?.iva_cobrado) || 0)
  }

  const pctIva = Math.round(Number(pctIvaVenta) || 5)
  const totalFacturaBruto = capitalTotal + interesTotal + ivaTotalPersistido

  // Descuentos aplicados cada uno a su propia base, sin mezclarse entre sí.
  const capitalNeto = Math.max(0, capitalTotal - descuentoCapitalTotal)
  const interesNeto = Math.max(0, interesTotal - descuentoInteresTotal)
  // El IVA sobre interés se recalcula sobre el interés NETO: `descuento_interes` ya viene
  // acompañado, del lado del backend, de la resta del 10% de IVA que le corresponde a ese monto
  // (ver `iva_cobrado` en `registrar_cobranzas_multiples`), así que reconstruirlo desde el
  // interés neto reproduce exactamente ese mismo valor ya reducido.
  const ivaInteresTotal = ivaInteresActivo && interesNeto > 0 ? ivaDesdeInteresMoratorio(interesNeto) : 0
  // El descuento de capital NO reduce su IVA: se sigue derivando del IVA persistido completo.
  const ivaBaseCapital = Math.max(0, ivaTotalPersistido - ivaInteresTotal)
  const capitalConIva = capitalNeto + ivaBaseCapital
  const totalExplicadoPorDescuentos = capitalNeto + interesNeto + ivaTotalPersistido
  const total = totalCobradoNeto > 0 ? totalCobradoNeto : totalFacturaBruto
  // Diferencia remanente no explicada por descuento_capital/descuento_interes (otros_cargos,
  // adelanto en el mismo recibo, redondeos): se suma como monto adicional no gravado.
  const extraNoGravado = totalCobradoNeto > 0 ? totalCobradoNeto - totalExplicadoPorDescuentos : 0

  const iva5 = pctIva === 5 ? ivaBaseCapital : 0
  const iva10 = (pctIva === 10 ? ivaBaseCapital : 0) + ivaInteresTotal
  const exentas = capitalConIva * 0.7 + extraNoGravado
  const gravadaCapital = capitalConIva * 0.3
  const gravadaInteresGross = interesNeto + ivaInteresTotal
  const gravada5 = pctIva === 5 ? gravadaCapital : 0
  const gravada10 = (pctIva === 10 ? gravadaCapital : 0) + gravadaInteresGross

  return { total, exentas, gravada5, gravada10, iva5, iva10 }
}
