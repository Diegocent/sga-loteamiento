"use client"

import { useState, useEffect, useMemo } from "react"
import { BusquedaRapida } from "./BusquedaRapida"
import { DatosPago } from "./DatosPago"
import { DesgloseImportes } from "./DesgloseImportes"
import { Button } from "@/components/ui/button"
import { Save, Printer, FileText, ArrowLeft, Plus, Pencil } from "lucide-react"
import { apiService } from "@/services/api"
import { useAuthStore } from "@/store/authStore"
import { generarEstadoCuenta, generarPlanillaCaja } from "@/lib/pdfGenerator"
import { generarFacturaPreimpresa } from "@/lib/facturaGenerator"
import { clienteFacturaDesdeApi } from "@/lib/clienteFacturaDesdeApi"
import { formatCurrency } from "@/lib/utils"
import { getApiErrorMessage } from "@/lib/apiError"
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog"
import { getSiguienteCuotaParaAdelanto, saldoTotalOperacion } from "@/lib/cobranzaSaldo"
import {
  capitalIvaTotalSinMoraDesdeFila,
  montosLineaRespetandoFechaPago,
  parseFechaIsoODdmmyyyy,
} from "@/lib/cobranzaFechaPago"
import {
  desgloseFacturaDesdeCobranzas,
  ivaDesdeInteresMoratorio,
  ivaDesdeMontoLinea70_30,
  totalBaseSinDescuentos,
  totalCobrarLineasConDescuento,
  type FuenteMontoCobranza,
} from "@/lib/ivaCuotas"
import { generarConceptoCobranza } from "@/lib/cobranzaConcepto"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import type { CuotaSeleccionada, DatosPagoForm } from "@/types/cobranza"

type FrozenPostCobroUi = {
  cuotas: number
  capital: number
  iva: number
  interes: number
  total: number
  subtotal: number
  interesExonerado: number
  ivaInteresExonerado: number
  totalCobrar: number
  nuevoSaldoResumen: number
  nuevoSaldoBase: number
}

function idDesdeRespuestaCobranza(res: unknown): number | null {
  if (res == null || typeof res !== "object") return null
  const o = res as Record<string, unknown>
  const inner = (o.data as Record<string, unknown> | undefined) ?? o
  const id = inner.id
  return typeof id === "number" ? id : null
}

interface FormularioCobranzaProps {
  onCancel: () => void
  onSuccess: () => void
  showNotification: (type: "success" | "error", message?: string, title?: string) => void
}

export function FormularioCobranza({ onCancel, onSuccess, showNotification }: FormularioCobranzaProps) {
  const { user } = useAuthStore()
  const [clienteCargado, setClienteCargado] = useState(false)
  const [cuotasSeleccionadas, setCuotasSeleccionadas] = useState<CuotaSeleccionada[]>([])
  const [datosPago, setDatosPago] = useState<DatosPagoForm>({
    fecha_cobro: new Date().toISOString().split("T")[0],
    cobrador_id: "",
    concepto: "",
    numero_factura: "",
    tipo_pago: "normal",
    monto_adelantado: 0,
  })
  const [facturaData, setFacturaData] = useState<any>(null)
  const [cobranzaIdsUltimoCobro, setCobranzaIdsUltimoCobro] = useState<number[]>([])
  const [guardandoCorreccionFactura, setGuardandoCorreccionFactura] = useState(false)
  const [cobranzaGuardada, setCobranzaGuardada] = useState(false)
  /**
   * Tras Guardar: totales del desglose + nuevo saldo que veía el usuario al confirmar,
   * sin volver a calcular cuando llega la venta refrescada (evita parpadeos).
   */
  const [frozenPostCobroUi, setFrozenPostCobroUi] = useState<null | FrozenPostCobroUi>(
    null,
  )
  const [descuentos, setDescuentos] = useState({
    descuento_capital: 0,
    descuento_interes: 0,
    otros_cargos: 0,
  })
  const [clienteData, setClienteData] = useState<any>(null)
  const [ventaData, setVentaData] = useState<any>(null)
  const [saving, setSaving] = useState(false)
  const [confirmGuardarOpen, setConfirmGuardarOpen] = useState(false)
  const [exonerarInteres, setExonerarInteres] = useState(false)
  // Cambia para forzar re-mount de BusquedaRapida (limpia su estado interno).
  const [busquedaResetKey, setBusquedaResetKey] = useState(0)
  const [cargandoEstadoCuenta, setCargandoEstadoCuenta] = useState(false)

  /** Limpia todo el formulario y deja la pantalla lista para una nueva cobranza. */
  const handleNuevaCobranza = () => {
    setClienteCargado(false)
    setClienteData(null)
    setVentaData(null)
    setCuotasSeleccionadas([])
    setDescuentos({ descuento_capital: 0, descuento_interes: 0, otros_cargos: 0 })
    setDatosPago({
      fecha_cobro: new Date().toISOString().split("T")[0],
      cobrador_id: "",
      concepto: "",
      numero_factura: "",
      tipo_pago: "normal",
      monto_adelantado: 0,
    })
    setFacturaData(null)
    setCobranzaIdsUltimoCobro([])
    setGuardandoCorreccionFactura(false)
    setCobranzaGuardada(false)
    setFrozenPostCobroUi(null)
    setExonerarInteres(false)
    setSaving(false)
    setConfirmGuardarOpen(false)
    setBusquedaResetKey((k) => k + 1)
  }

  useEffect(() => {
    if (!clienteCargado) return
    if (String(datosPago.numero_factura || "").trim()) return
    let activo = true
    ;(async () => {
      try {
        const resp = await apiService.getSiguienteNumeroFactura()
        const numero = String((resp as any)?.siguiente_numero || (resp as any)?.numero_factura || "").trim()
        if (activo && numero) {
          setDatosPago((prev) => ({ ...prev, numero_factura: numero }))
        }
      } catch {
        // Si falla, el usuario puede completar el número manualmente.
      }
    })()
    return () => {
      activo = false
    }
  }, [clienteCargado, datosPago.numero_factura])

  // Actualiza el concepto automáticamente si cambia el monto adelantado o las cuotas seleccionadas
  useEffect(() => {
    if (cobranzaGuardada) return
    if (frozenPostCobroUi != null) return
    const itemsMensuales = cuotasSeleccionadas.filter(
      (c: any) =>
        c &&
        c.id !== "entrega" &&
        !c.es_entrega &&
        !c.es_refuerzo &&
        !(typeof c.id === "string" && String(c.id).startsWith("refuerzo-pendiente-")) &&
        !c.es_contado &&
        c.id !== "contado",
    )
    const infoAd =
      datosPago.monto_adelantado && Number(datosPago.monto_adelantado) > 0
        ? getSiguienteCuotaParaAdelanto(ventaData?.cuotas, itemsMensuales)
        : null
    const conceptoFinal = generarConceptoCobranza({
      cuotas: cuotasSeleccionadas as any,
      venta: ventaData as any,
      montoAdelantado: Number(datosPago.monto_adelantado) || 0,
      numeroAdelantoObjetivo: infoAd?.cuota?.numero_cuota ?? null,
    })
    setDatosPago((prev) => ({
      ...prev,
      concepto: conceptoFinal,
    }));
  }, [datosPago.monto_adelantado, cuotasSeleccionadas, ventaData, cobranzaGuardada, frozenPostCobroUi])

  const handleBusquedaExitosa = (cuotas: any[], cliente: any, venta: any) => {
    setClienteCargado(true)
    setClienteData(cliente)
    setVentaData(venta)
    setCuotasSeleccionadas([])
    setDescuentos({
      descuento_capital: 0,
      descuento_interes: 0,
      otros_cargos: 0,
    })
    setDatosPago((prev) => ({
      ...prev,
      concepto: "",
      numero_factura: prev.numero_factura || "",
      tipo_pago: "normal",
      monto_adelantado: 0,
    }))
    setExonerarInteres(false)
    const esVentaContado = (venta?.forma_pago || "").toLowerCase() === "contado"
    if (esVentaContado) {
      const itemContadoApi = (cuotas || []).find((c: any) => c?.id === "contado" || c?.es_contado)
      const ivaPct = Number(venta?.iva_porcentaje) || 5
      const totalContado = Number(venta?.precio_neto) || Number(venta?.precio) || 0
      const iva = Math.round(ivaDesdeMontoLinea70_30(totalContado, ivaPct))
      const itemContado =
        itemContadoApi ||
        ({
          id: "contado",
          es_contado: true,
          numero_cuota: "Contado",
          fecha_vencimiento: venta?.fecha || null,
          capital: Math.round(totalContado - iva),
          interes: 0,
          iva,
          total: totalContado,
          estado: "Pendiente",
          saldo: totalContado,
        } as any)
      setCuotasSeleccionadas([itemContado])
      const conceptoContado = generarConceptoCobranza({
        cuotas: [itemContado] as any,
        venta: venta as any,
      })
      setDatosPago((prev) => ({
        ...prev,
        concepto: conceptoContado,
        tipo_pago: "normal",
        monto_adelantado: 0,
      }))
    }
    // Si no hay cuotas pero hay venta, permitir pago adelantado
    if (cuotas.length === 0 && venta) {
      // No mostrar alerta, simplemente permitir continuar
      // El usuario podrá seleccionar pago adelantado
    }
  }

  const handleSeleccionCuotas = (cuotas: CuotaSeleccionada[]) => {
    // Eliminar duplicados por ID antes de establecer
    const cuotasUnicas = cuotas.reduce((acc: CuotaSeleccionada[], cuota: CuotaSeleccionada) => {
      if (!acc.find((c: CuotaSeleccionada) => c.id === cuota.id)) {
        acc.push(cuota)
      }
      return acc
    }, [])
    setCuotasSeleccionadas(cuotasUnicas)

    const itemsMensuales = cuotasUnicas.filter(
      (c: any) =>
        c &&
        c.id !== "entrega" &&
        !c.es_entrega &&
        !c.es_refuerzo &&
        !(typeof c.id === "string" && String(c.id).startsWith("refuerzo-pendiente-")) &&
        !c.es_contado &&
        c.id !== "contado",
    )
    const infoAd =
      datosPago.monto_adelantado && Number(datosPago.monto_adelantado) > 0
        ? getSiguienteCuotaParaAdelanto(ventaData?.cuotas, itemsMensuales)
        : null
    const conceptoFinal = generarConceptoCobranza({
      cuotas: cuotasUnicas as any,
      venta: ventaData as any,
      montoAdelantado: Number(datosPago.monto_adelantado) || 0,
      numeroAdelantoObjetivo: infoAd?.cuota?.numero_cuota ?? null,
    })
    setDatosPago((prev) => ({
      ...prev,
      concepto: conceptoFinal,
    }))
  }

  const calcularTotales = () => {
    const fechaPago = String(datosPago.fecha_cobro || "").trim().split("T")[0]
    const pctIva = Math.round(Number(ventaData?.iva_porcentaje) || 5)
    const totalesBase = cuotasSeleccionadas.reduce(
      (acc, cuota) => {
        const m = exonerarInteres
          ? capitalIvaTotalSinMoraDesdeFila(cuota as any, ventaData, pctIva)
          : montosLineaRespetandoFechaPago(cuota as any, fechaPago, ventaData)
        const capital = m.capital
        const iva = m.iva
        const interes = m.interes
        const total = m.total
        return {
          cuotas: acc.cuotas + 1,
          capital: acc.capital + capital,
          iva: acc.iva + iva,
          interes: acc.interes + interes,
          total: acc.total + total,
        }
      },
      { cuotas: 0, capital: 0, iva: 0, interes: 0, total: 0 },
    )

    // El descuento de interés se ingresa como interés PURO (sin su IVA): igual que hace el
    // backend en `registrar_cobranzas_multiples`, se descuenta también el 10% de IVA
    // correspondiente a ese monto, para que esta vista previa coincida con lo que realmente
    // queda persistido al guardar el cobro (y con lo que arma la factura).
    const ivaInteresActivo = ventaData?.iva_interes !== false
    const ivaAutoDescontadoPorInteres = ivaInteresActivo
      ? ivaDesdeInteresMoratorio(descuentos.descuento_interes || 0)
      : 0
    const ivaAjustado = Math.max(0, totalesBase.iva - ivaAutoDescontadoPorInteres)

    const subtotal =
      totalesBase.capital +
      totalesBase.interes +
      descuentos.otros_cargos -
      descuentos.descuento_capital -
      descuentos.descuento_interes
    let totalCobrar = subtotal + ivaAjustado
    
    // Si es pago adelantado, sumar el monto adelantado al total a cobrar
    if (datosPago.tipo_pago === "adelantado") {
      totalCobrar += Number(datosPago.monto_adelantado) || 0
    }

    return {
      ...totalesBase,
      iva: ivaAjustado,
      subtotal,
      interesExonerado: 0,
      ivaInteresExonerado: 0,
      totalCobrar,
      // Para el "nuevo saldo": un descuento condona deuda, no la posterga (ver `ivaCuotas.ts`).
      totalBaseSinDescuentos: totalBaseSinDescuentos(totalesBase, descuentos.otros_cargos || 0),
    }
  }

  const distribuirMonto = (monto: number, cuotas: CuotaSeleccionada[], key: "capital" | "interes") => {
    if (!monto || monto <= 0 || cuotas.length === 0) {
      return cuotas.map(() => 0)
    }
    let restante = monto
    return cuotas.map((cuota) => {
      if (restante <= 0) return 0
      const limite = Number((cuota as any)[key]) || 0
      if (limite <= 0) {
        return 0
      }
      const aplicado = Math.min(restante, limite)
      restante -= aplicado
      return aplicado
    })
  }

  const esEntrega = (c: any) => c.id === "entrega" || c.es_entrega === true
  const esContado = (c: any) => c.id === "contado" || c.es_contado === true
  const esRefuerzo = (c: any) =>
    c?.es_refuerzo === true ||
    (typeof c?.id === "string" && String(c.id).startsWith("refuerzo-pendiente-"))

  const numeroRefuerzoDesdeId = (c: any): number => {
    const m = String(c?.id ?? "").match(/refuerzo-pendiente-(\d+)/)
    return m ? parseInt(m[1], 10) : 0
  }

  /** Alineado al backend: adelanto aplica a la siguiente cuota pendiente no incluida en este cobro. */
  const validarAdelantoSiAplica = (): string | null => {
    if (datosPago.tipo_pago !== "adelantado") return null
    const esVentaContado = (ventaData?.forma_pago || "").toLowerCase() === "contado"
    const itemsCuotasMensuales = esVentaContado
      ? []
      : cuotasSeleccionadas.filter((c: any) => !esEntrega(c) && !esRefuerzo(c) && !esContado(c))
    if (itemsCuotasMensuales.length === 0) {
      return "Para usar adelanto, seleccione al menos una cuota mensual en el calendario."
    }
    const monto = Number(datosPago.monto_adelantado) || 0
    if (monto <= 0) return "Debe ingresar un monto adelantado válido."
    const info = getSiguienteCuotaParaAdelanto(ventaData?.cuotas, itemsCuotasMensuales)
    if (!info || info.saldo <= 0) {
      return "No hay una cuota siguiente pendiente para aplicar el adelanto."
    }
    const t = calcularTotales()
    // El "nuevo saldo" se calcula sobre el monto SIN descuentos: un descuento condona deuda, no
    // la posterga, así que no debe hacer que el saldo pendiente disponible para adelanto aumente.
    const nuevoSaldoB = Math.max(0, saldoTotalOperacion(ventaData) - t.totalBaseSinDescuentos)
    const maxMonto = Math.min(info.saldo, nuevoSaldoB)
    if (monto > maxMonto + 0.01) {
      return `El monto adelantado no puede ser mayor a ${formatCurrency(maxMonto)} (saldo de la cuota objetivo y tope del saldo de la operación).`
    }
    return null
  }

  const validarRefuerzosSeleccion = (refuerzoItems: any[], venta: any): string | null => {
    if (refuerzoItems.length === 0) return null
    const pagados = Number(venta?.cantidad_refuerzos_pagados) || 0
    const firstPending = pagados + 1
    const ns = refuerzoItems
      .map((r) => numeroRefuerzoDesdeId(r))
      .filter((n) => n > 0)
      .sort((a, b) => a - b)
    if (ns.length !== refuerzoItems.length) return "Selección de refuerzo inválida."
    for (let i = 0; i < ns.length; i++) {
      if (ns[i] !== firstPending + i) {
        return "Los refuerzos deben pagarse en orden, sin saltos (desde el siguiente pendiente)."
      }
    }
    return null
  }

  const handleGuardar = async () => {
    if (!String(datosPago.numero_factura || "").trim()) {
      showNotification("error", "Indique el número de factura.")
      return
    }
    const esVentaContado = (ventaData?.forma_pago || "").toLowerCase() === "contado"
    const fechaCobroStr = String(datosPago.fecha_cobro || "").trim()
    if (!fechaCobroStr) {
      showNotification("error", "Indique la fecha de cobro.")
      return
    }
    if (cuotasSeleccionadas.length === 0 && !esVentaContado) {
      showNotification("error", "Debe seleccionar al menos un ítem (Pago al contado, entrega, refuerzo o cuotas)")
      return
    }

    if (esVentaContado) {
      const precioOp = Number(ventaData?.precio_neto) || Number(ventaData?.precio) || 0
      if (precioOp <= 0) {
        showNotification("error", "La venta al contado no tiene precio definido; no se puede registrar el cobro.")
        return
      }
    }

    if (!datosPago.cobrador_id) {
      showNotification("error", "Seleccione el cobrador (o la opción Oficina).")
      return
    }

    let cobradorId: number | null = null
    if (datosPago.cobrador_id !== "oficina") {
      cobradorId = Number.parseInt(datosPago.cobrador_id)
      if (Number.isNaN(cobradorId)) {
        showNotification("error", "El cobrador seleccionado no es válido")
        return
      }
    }

    const entregaItems = esVentaContado ? [] : cuotasSeleccionadas.filter((c: any) => esEntrega(c))
    const refuerzoItems = esVentaContado ? [] : cuotasSeleccionadas
      .filter((c: any) => esRefuerzo(c))
      .sort((a, b) => numeroRefuerzoDesdeId(a) - numeroRefuerzoDesdeId(b))
    const contadoItems = esVentaContado
      ? (cuotasSeleccionadas.filter((c: any) => esContado(c)).length > 0
          ? cuotasSeleccionadas.filter((c: any) => esContado(c))
          : [{ id: "contado", es_contado: true, total: Number(ventaData?.precio_neto) || Number(ventaData?.precio) || 0, iva: 0 } as any])
      : cuotasSeleccionadas.filter((c: any) => esContado(c))

    const errRef = validarRefuerzosSeleccion(refuerzoItems, ventaData)
    if (errRef) {
      showNotification("error", errRef)
      return
    }

    const errAdelanto = validarAdelantoSiAplica()
    if (errAdelanto) {
      showNotification("error", errAdelanto)
      return
    }

    setConfirmGuardarOpen(true)
  }

  const ejecutarGuardar = async () => {
    if (!String(datosPago.numero_factura || "").trim()) {
      setConfirmGuardarOpen(false)
      showNotification("error", "Indique el número de factura.")
      return
    }
    const esVentaContado = (ventaData?.forma_pago || "").toLowerCase() === "contado"
    const fechaCobroStr = String(datosPago.fecha_cobro || "").trim()
    if (!fechaCobroStr) {
      setConfirmGuardarOpen(false)
      showNotification("error", "Indique la fecha de cobro.")
      return
    }
    if (cuotasSeleccionadas.length === 0 && !esVentaContado) {
      setConfirmGuardarOpen(false)
      showNotification("error", "Debe seleccionar al menos un ítem (Entrega o cuotas)")
      return
    }

    if (esVentaContado) {
      const precioOp = Number(ventaData?.precio_neto) || Number(ventaData?.precio) || 0
      if (precioOp <= 0) {
        setConfirmGuardarOpen(false)
        showNotification("error", "La venta al contado no tiene precio definido; no se puede registrar el cobro.")
        return
      }
    }

    if (!datosPago.cobrador_id) {
      setConfirmGuardarOpen(false)
      showNotification("error", "Seleccione el cobrador (o la opción Oficina).")
      return
    }

    let cobradorId: number | null = null
    if (datosPago.cobrador_id !== "oficina") {
      cobradorId = Number.parseInt(datosPago.cobrador_id)
      if (Number.isNaN(cobradorId)) {
        setConfirmGuardarOpen(false)
        showNotification("error", "El cobrador seleccionado no es válido")
        return
      }
    }

    const entregaItems = esVentaContado ? [] : cuotasSeleccionadas.filter((c: any) => esEntrega(c))
    const refuerzoItems = esVentaContado ? [] : cuotasSeleccionadas
      .filter((c: any) => esRefuerzo(c))
      .sort((a, b) => numeroRefuerzoDesdeId(a) - numeroRefuerzoDesdeId(b))
    const itemsCuotasMensualesRaw = esVentaContado ? [] : cuotasSeleccionadas.filter((c: any) => !esEntrega(c) && !esRefuerzo(c) && !esContado(c))
    const itemsCuotasMensuales = itemsCuotasMensualesRaw.map((c: any) => ({
      ...c,
      ...montosLineaRespetandoFechaPago(c as any, fechaCobroStr, ventaData),
    }))
    const contadoItems = esVentaContado
      ? (cuotasSeleccionadas.filter((c: any) => esContado(c)).length > 0
          ? cuotasSeleccionadas.filter((c: any) => esContado(c))
          : [{ id: "contado", es_contado: true, total: Number(ventaData?.precio_neto) || Number(ventaData?.precio) || 0, iva: 0 } as any])
      : cuotasSeleccionadas.filter((c: any) => esContado(c))

    const errRef = validarRefuerzosSeleccion(refuerzoItems, ventaData)
    if (errRef) {
      setConfirmGuardarOpen(false)
      showNotification("error", errRef)
      return
    }

    const errAdelantoEj = validarAdelantoSiAplica()
    if (errAdelantoEj) {
      setConfirmGuardarOpen(false)
      showNotification("error", errAdelantoEj)
      return
    }

    const ivaPorcentajeVenta = ventaData?.iva_porcentaje || 5
    try {
      setSaving(true)
      const idsRegistrados: number[] = []
      let cobranzaEntrega: any = null
      let cobranzaContado: any = null
      let responseMulti: any = null
      const cobranzasRefuerzo: any[] = []

      if (contadoItems.length > 0 && ventaData?.id) {
        const itemContado = contadoItems[0]
        const conceptoContado =
          generarConceptoCobranza({ cuotas: [itemContado] as any, venta: ventaData as any }) ||
          "Pago al contado"
        const payloadContado = {
          tipo_cobranza: "contado",
          venta_id: ventaData.id,
          fecha_cobro: datosPago.fecha_cobro,
          cobrador_id: cobradorId,
          concepto: conceptoContado,
          importe_cuota: Number(itemContado.total) || Number(ventaData.precio_neto) || Number(ventaData.precio) || 0,
          iva_cobrado: Number(itemContado.iva) || 0,
          interes_cobrado: 0,
          otros_cargos: 0,
          descuento_capital: 0,
          descuento_interes: 0,
          numero_factura: String(datosPago.numero_factura || "").trim(),
        }
        cobranzaContado = await apiService.createCobranza(payloadContado)
        const idC = idDesdeRespuestaCobranza(cobranzaContado)
        if (idC != null) idsRegistrados.push(idC)
      }

      if (entregaItems.length > 0 && ventaData?.id) {
        const ent0 = entregaItems[0]
        const feEnt =
          parseFechaIsoODdmmyyyy(ventaData?.fecha_entrega) ?? parseFechaIsoODdmmyyyy(ventaData?.fecha)
        const fpEnt = String(fechaCobroStr || "").trim().split("T")[0]
        const refFechaEntrega = exonerarInteres && feEnt ? feEnt : fpEnt
        const itemEntrega = {
          ...ent0,
          ...montosLineaRespetandoFechaPago(ent0 as any, refFechaEntrega, ventaData),
        }
        const interesEntrega = Number(itemEntrega.interes) || 0
        const conceptoEntrega =
          generarConceptoCobranza({ cuotas: [itemEntrega] as any, venta: ventaData as any }) ||
          "Pago entrega inicial"
        const payloadEntrega = {
          tipo_cobranza: "entrega",
          venta_id: ventaData.id,
          fecha_cobro: datosPago.fecha_cobro,
          cobrador_id: cobradorId,
          concepto: conceptoEntrega,
          importe_cuota: Number(itemEntrega.capital) || 0,
          iva_cobrado: Number(itemEntrega.iva) || 0,
          interes_cobrado: interesEntrega,
          otros_cargos: 0,
          descuento_capital: 0,
          descuento_interes: 0,
          numero_factura: String(datosPago.numero_factura || "").trim(),
        }
        cobranzaEntrega = await apiService.createCobranza(payloadEntrega)
        const idE = idDesdeRespuestaCobranza(cobranzaEntrega)
        if (idE != null) idsRegistrados.push(idE)
      }

      if (itemsCuotasMensuales.length > 0) {
        const distribucionCapital = distribuirMonto(descuentos.descuento_capital, itemsCuotasMensuales, "capital")
        const distribucionInteres = distribuirMonto(descuentos.descuento_interes, itemsCuotasMensuales, "interes")
        const fpGuardar = String(fechaCobroStr || "").trim().split("T")[0]
        const pctGuardar = Math.round(Number(ventaData?.iva_porcentaje) || 5)
        const cuotasPayload = itemsCuotasMensuales.map((cuota, index) => {
          const m = exonerarInteres
            ? capitalIvaTotalSinMoraDesdeFila(cuota as any, ventaData, pctGuardar)
            : montosLineaRespetandoFechaPago(cuota as any, fpGuardar, ventaData)
          return {
            cuota_id: cuota.id,
            capital: Number(m.capital) || 0,
            interes: Number(m.interes) || 0,
            iva: Number(m.iva) || 0,
            otros_cargos: index === 0 ? descuentos.otros_cargos || 0 : 0,
            descuento_capital: distribucionCapital[index] || 0,
            descuento_interes: distribucionInteres[index] || 0,
          }
        })
        const montoAdelantoNum =
          datosPago.tipo_pago === "adelantado" ? Number(datosPago.monto_adelantado) || 0 : 0
        // Replica exactamente el cálculo del backend (incluida la reducción automática del 10% de
        // IVA sobre `descuento_interes`), para que este HINT enviado como `total_cobrar` no quede
        // desactualizado y termine pisando el total correcto que calcula el backend.
        const totalCobrarCuotas = totalCobrarLineasConDescuento(
          cuotasPayload,
          ventaData?.iva_interes !== false,
        )
        const payload: any = {
          cuotas: cuotasPayload,
          fecha_cobro: datosPago.fecha_cobro,
          cobrador_id: cobradorId,
          concepto: datosPago.concepto,
          cliente_id: clienteData.id,
          venta_id: ventaData?.id,
          total_cobrar: totalCobrarCuotas + montoAdelantoNum,
          tipo_pago: datosPago.tipo_pago,
          exonerar_interes: exonerarInteres,
          numero_factura: String(datosPago.numero_factura || "").trim(),
        }
        if (montoAdelantoNum > 0) {
          payload.monto_adelantado = montoAdelantoNum
        }
        responseMulti = await apiService.registrarCobranzasMultiples(payload)
        const recs = (responseMulti as { recibos?: unknown[] })?.recibos
        if (Array.isArray(recs)) {
          for (const r of recs) {
            const idR = idDesdeRespuestaCobranza(r)
            if (idR != null) idsRegistrados.push(idR)
          }
        }
      }

      if (refuerzoItems.length > 0 && ventaData?.id) {
        for (const raw of refuerzoItems) {
          const item = { ...raw, ...montosLineaRespetandoFechaPago(raw as any, fechaCobroStr, ventaData) }
          const conceptoRef = generarConceptoCobranza({
            cuotas: [{ ...item, es_refuerzo: true }] as any,
            venta: ventaData as any,
          })
          const payloadRef = {
            tipo_cobranza: "refuerzo",
            venta_id: ventaData.id,
            fecha_cobro: datosPago.fecha_cobro,
            cobrador_id: cobradorId,
            concepto: conceptoRef,
            importe_cuota: Number(item.total) || 0,
            iva_cobrado: 0,
            interes_cobrado: 0,
            otros_cargos: 0,
            descuento_capital: 0,
            descuento_interes: 0,
            exonerar_interes: exonerarInteres,
            numero_factura: String(datosPago.numero_factura || "").trim(),
          }
          const cob = await apiService.createCobranza(payloadRef)
          cobranzasRefuerzo.push(cob)
          const idRf = idDesdeRespuestaCobranza(cob)
          if (idRf != null) idsRegistrados.push(idRf)
        }
      }


      // NUEVO: Un solo item en la factura, con el mismo concepto que la pantalla.
      // Fuente de verdad: los montos REALMENTE persistidos por el backend en cada cobranza
      // (importe_cuota, iva_cobrado, interes_cobrado). Antes se recalculaba un 70/30 sobre el
      // total combinado (capital + interés), lo que arrastraba el interés dentro del split y
      // dejaba la columna "Gravada 10%" (IVA sobre interés, siempre al 10% aunque la venta
      // facture al 5%) sin cargar en la factura impresa. Ver `desgloseFacturaDesdeCobranzas`.
      const fuentesCobro: FuenteMontoCobranza[] = []
      if (cobranzaContado) fuentesCobro.push(cobranzaContado)
      if (cobranzaEntrega) fuentesCobro.push(cobranzaEntrega)
      const recibosMulti = (responseMulti as { recibos?: FuenteMontoCobranza[] })?.recibos
      if (Array.isArray(recibosMulti)) fuentesCobro.push(...recibosMulti)
      fuentesCobro.push(...cobranzasRefuerzo)

      const ivaInteresActivo = ventaData?.iva_interes !== false
      const { total: totalFactura, exentas, gravada5, gravada10, iva5, iva10 } = desgloseFacturaDesdeCobranzas(
        fuentesCobro,
        Number(ivaPorcentajeVenta) || 5,
        ivaInteresActivo,
      )
      const itemsFactura = [
        {
          descripcion: datosPago.concepto || "Pago de cuota/s",
          cantidad: 1,
          precioUnitario: totalFactura,
          exentas,
          iva5,
          iva10,
          // Explícitos (no derivados de iva5/iva10 en facturaGenerator): evita amplificar por
          // 21/11 el redondeo a guaraníes enteros ya aplicado a iva5/iva10 persistidos.
          baseGravada5: gravada5,
          baseGravada10: gravada10,
        },
      ]
      const cobranzaRef = cobranzaContado || cobranzaEntrega || responseMulti?.recibos?.[0] || cobranzasRefuerzo[0]
      if (itemsFactura.length > 0 && cobranzaRef) {
        const ts = calcularTotales()
        const st = saldoTotalOperacion(ventaData)
        const adelantoN =
          datosPago.tipo_pago === "adelantado" ? Number(datosPago.monto_adelantado) || 0 : 0
        // Sin descuentos: un descuento condona deuda, no la posterga (ver `totalBaseSinDescuentos`).
        const nuevoSaldoBaseSnap = Math.max(0, st - ts.totalBaseSinDescuentos)
        const nuevoSaldoSnap = Math.max(0, nuevoSaldoBaseSnap - adelantoN)
        setFrozenPostCobroUi({
          cuotas: ts.cuotas,
          capital: ts.capital,
          iva: ts.iva,
          interes: ts.interes,
          total: ts.total,
          subtotal: ts.subtotal,
          interesExonerado: ts.interesExonerado,
          ivaInteresExonerado: ts.ivaInteresExonerado,
          totalCobrar: ts.totalCobrar,
          nuevoSaldoResumen: nuevoSaldoSnap,
          nuevoSaldoBase: nuevoSaldoBaseSnap,
        })

        try {
          const lote = ventaData?.lote
          if (lote?.fraccion_id != null && lote.id != null) {
            const resp = (await apiService.getCuotasVencidas(
              Number(lote.fraccion_id),
              lote.manzana ?? "",
              Number(lote.id),
            )) as any
            if (resp.venta) {
              const vUp = resp.venta
              if (!vUp.cuotas && resp.cuotas) vUp.cuotas = resp.cuotas
              try {
                if (vUp.id != null) {
                  const saldoResp = (await apiService.getSaldoOperacionVenta(vUp.id)) as {
                    saldo?: number | null
                  }
                  if (saldoResp?.saldo != null && !Number.isNaN(Number(saldoResp.saldo))) {
                    vUp.saldo_operacion_servidor = Number(saldoResp.saldo)
                  }
                }
              } catch {
                //
              }
              setVentaData(vUp)
            }
            if (resp.cliente) setClienteData(resp.cliente)
          }
        } catch {
          //
        }

        try {
          const usado = String(datosPago.numero_factura || "").trim()
          if (usado) {
            await apiService.actualizarNumeradorFactura(usado)
          }
        } catch {
          //
        }

        setCobranzaIdsUltimoCobro(idsRegistrados)
        setFacturaData({
          numeroFactura: String(datosPago.numero_factura || cobranzaRef.numero_factura || cobranzaRef.numero_recibo || ""),
          fechaEmision: datosPago.fecha_cobro,
          cliente: clienteFacturaDesdeApi(clienteData),
          items: itemsFactura,
          subtotal: totalFactura,
          iva5,
          iva10,
          totalIva: iva5 + iva10,
          total: totalFactura,
          formaPago: (ventaData?.forma_pago || "").toLowerCase() === "contado" ? "Contado" : "Crédito",
        })
        setCobranzaGuardada(true)
      }

      showNotification("success", "Cobranza registrada exitosamente. Puede imprimir la factura ahora.")
    } catch (error: unknown) {
      const backendMessage = getApiErrorMessage(error, "No se pudo registrar la cobranza.")
      showNotification("error", `Error al registrar cobranza: ${backendMessage}`)
    } finally {
      setSaving(false)
      setConfirmGuardarOpen(false)
    }
  }

  const imprimirFactura = async () => {
    if (!facturaData) {
      showNotification("error", "No hay datos de factura para imprimir")
      return
    }
    const num = String(datosPago.numero_factura || facturaData.numeroFactura || "").trim()
    const conceptoImp = String(datosPago.concepto || "").trim()
    const items =
      facturaData.items?.length > 0
        ? facturaData.items.map((it: { descripcion?: string }, ix: number) =>
            ix === 0 && conceptoImp ? { ...it, descripcion: conceptoImp } : it,
          )
        : facturaData.items
    await generarFacturaPreimpresa({
      ...facturaData,
      numeroFactura: num || facturaData.numeroFactura,
      items: items || facturaData.items,
    })
  }

  const persistirCorreccionNumeroFactura = async () => {
    const n = String(datosPago.numero_factura || "").trim()
    if (!n) {
      showNotification("error", "Indique el número de factura corregido.")
      return
    }
    if (cobranzaIdsUltimoCobro.length === 0) {
      showNotification("error", "No hay recibos asociados para actualizar el número.")
      return
    }
    try {
      setGuardandoCorreccionFactura(true)
      await apiService.actualizarNumeroFacturaLote({
        cobranza_ids: cobranzaIdsUltimoCobro,
        numero_factura: n,
      })
      try {
        await apiService.actualizarNumeradorFactura(n)
      } catch {
        //
      }
      setFacturaData((prev: any) => (prev ? { ...prev, numeroFactura: n } : prev))
      showNotification("success", "Número de factura actualizado en los recibos registrados.")
    } catch (e: unknown) {
      showNotification("error", getApiErrorMessage(e, "No se pudo actualizar el número de factura."))
    } finally {
      setGuardandoCorreccionFactura(false)
    }
  }

  const imprimirEstadoCuenta = async () => {
    if (!clienteData || !ventaData) {
      showNotification("error", "Cargue la venta con la búsqueda antes de imprimir el estado de cuenta")
      return
    }
    const lote = ventaData.lote
    if (lote?.fraccion_id == null || lote.id == null) {
      showNotification("error", "Falta ubicación del lote para armar el estado de cuenta. Vuelva a buscar.")
      return
    }
    const usuarioNombre = user?.nombre || user?.usuario || ""
    try {
      setCargandoEstadoCuenta(true)
      const resp = await apiService.getEstadoCuentaDetalle(
        Number(lote.fraccion_id),
        lote.manzana ?? "",
        Number(lote.id),
      ) as any
      const ventaPdf = { ...(resp.venta || ventaData), estado_cuenta_completo: true as const }
      if (resp.cuotas) ventaPdf.cuotas = resp.cuotas
      if (resp.cliente) {
        await generarEstadoCuenta({
          cliente: resp.cliente,
          ventaData: ventaPdf,
          usuario: usuarioNombre,
          usuarioGenerador: usuarioNombre,
        })
      } else {
        await generarEstadoCuenta({
          cliente: clienteData,
          ventaData: ventaPdf,
          usuario: usuarioNombre,
          usuarioGenerador: usuarioNombre,
        })
      }
    } catch (e: unknown) {
      const msg = getApiErrorMessage(e, "No se pudo obtener el plan completo")
      showNotification("error", `${msg} Se intentará con los datos cargados.`)
      await generarEstadoCuenta({
        cliente: clienteData,
        ventaData,
        usuario: usuarioNombre,
        usuarioGenerador: usuarioNombre,
      })
    } finally {
      setCargandoEstadoCuenta(false)
    }
  }

  const tieneResumenPostCobroCongelado = frozenPostCobroUi != null
  const totalesEnVivo = calcularTotales()
  const totales = tieneResumenPostCobroCongelado
    ? {
        cuotas: frozenPostCobroUi.cuotas,
        capital: frozenPostCobroUi.capital,
        iva: frozenPostCobroUi.iva,
        interes: frozenPostCobroUi.interes,
        total: frozenPostCobroUi.total,
        subtotal: frozenPostCobroUi.subtotal,
        interesExonerado: frozenPostCobroUi.interesExonerado,
        ivaInteresExonerado: frozenPostCobroUi.ivaInteresExonerado,
        totalCobrar: frozenPostCobroUi.totalCobrar,
      }
    : totalesEnVivo
  
  const saldoTotalActual = saldoTotalOperacion(ventaData)
  // "Nuevo saldo" = deuda pendiente del resto de la operación, calculada SIN descuentos: un
  // descuento condona deuda (no la posterga), así que las cuotas de este cobro quedan igual de
  // "saldadas" con o sin descuento (ver `totalBaseSinDescuentos` en `calcularTotales`).
  const nuevoSaldoBase = tieneResumenPostCobroCongelado
    ? frozenPostCobroUi.nuevoSaldoBase
    : Math.max(0, saldoTotalActual - totalesEnVivo.totalBaseSinDescuentos)

  const nuevoSaldoResumenPantalla = tieneResumenPostCobroCongelado
    ? frozenPostCobroUi.nuevoSaldoResumen
    : Math.max(
          0,
          nuevoSaldoBase -
            (datosPago.tipo_pago === "adelantado" ? Number(datosPago.monto_adelantado) || 0 : 0),
        )

  const formularioSoloLectura =
    clienteCargado && (cobranzaGuardada || tieneResumenPostCobroCongelado)

  const adelantoMeta = useMemo(() => {
    const esVentaContado = (ventaData?.forma_pago || "").toLowerCase() === "contado"
    if (
      cobranzaGuardada ||
      frozenPostCobroUi != null ||
      esVentaContado ||
      datosPago.tipo_pago !== "adelantado"
    ) {
      return { nro: null as number | null, max: 0 }
    }
    const items = cuotasSeleccionadas.filter((c: any) => !esEntrega(c) && !esRefuerzo(c) && !esContado(c))
    const info = getSiguienteCuotaParaAdelanto(ventaData?.cuotas, items)
    if (!info) return { nro: null, max: 0 }
    const t = calcularTotales()
    // Sin descuentos: un descuento condona deuda, no la posterga (ver `totalBaseSinDescuentos`).
    const nuevoSaldoB = Math.max(0, saldoTotalOperacion(ventaData) - t.totalBaseSinDescuentos)
    return {
      nro: info.cuota?.numero_cuota != null ? Number(info.cuota.numero_cuota) : null,
      max: Math.min(info.saldo, nuevoSaldoB),
    }
  }, [
    cobranzaGuardada,
    frozenPostCobroUi,
    ventaData,
    cuotasSeleccionadas,
    datosPago.tipo_pago,
    datosPago.monto_adelantado,
    descuentos,
  ])

  return (
    <div className="space-y-6">
      {saving && (
        <div className="fixed left-0 top-0 z-[210] h-1 w-full bg-primary/20">
          <div className="h-full w-1/3 animate-pulse bg-primary" />
        </div>
      )}
      <ConfirmActionDialog
        open={confirmGuardarOpen}
        onOpenChange={(open) => {
          if (!open) setConfirmGuardarOpen(false)
        }}
        title="Confirmar registro de cobro"
        description={
          "¿Está seguro de que desea registrar este cobro en el sistema?\n\nSe generarán los recibos y se actualizarán cuotas / entrega / refuerzos según corresponda."
        }
        confirmLabel="Sí, registrar cobro"
        cancelLabel="Cancelar"
        loading={saving}
        onConfirm={ejecutarGuardar}
      />

      <BusquedaRapida
        key={busquedaResetKey}
        onBusquedaExitosa={handleBusquedaExitosa}
        showNotification={showNotification}
        soloLectura={formularioSoloLectura}
      />

      {clienteCargado && (
        <>
          <DatosPago
            clienteData={clienteData}
            ventaData={ventaData}
            cuotasSeleccionadas={cuotasSeleccionadas}
            datosPago={datosPago}
            onDatosPagoChange={setDatosPago}
            onSeleccionCuotas={handleSeleccionCuotas}
            totales={totales}
            nuevoSaldo={nuevoSaldoBase}
            adelantoCuotaDestino={adelantoMeta.nro}
            adelantoMontoMaximo={adelantoMeta.max}
            fechaCobroReferencia={datosPago.fecha_cobro}
            soloLectura={formularioSoloLectura}
            mantenerEditableNumeroFactura={cobranzaGuardada}
          />

          <DesgloseImportes 
            totales={totales} 
            descuentos={descuentos} 
            onDescuentosChange={setDescuentos} 
            ventaData={ventaData}
            cuotasSeleccionadas={cuotasSeleccionadas}
            montoAdelantado={datosPago.tipo_pago === "adelantado" ? Number(datosPago.monto_adelantado) || 0 : 0}
            nuevoSaldoCalculado={nuevoSaldoResumenPantalla}
            soloLectura={formularioSoloLectura}
          />

          <div className="flex items-center space-x-2 rounded-md border p-3">
            <Checkbox
              id="exonerarInteres"
              checked={exonerarInteres}
              onCheckedChange={(v) => setExonerarInteres(Boolean(v))}
              disabled={saving || formularioSoloLectura}
            />
            <Label htmlFor="exonerarInteres">No cobrar interés moratorio (ni IVA sobre interés)</Label>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                className="h-10 min-h-10 bg-transparent"
                onClick={cobranzaGuardada ? onSuccess : onCancel}
                disabled={saving}
              >
                {cobranzaGuardada ? (
                  <>
                    <ArrowLeft className="mr-2 h-4 w-4 shrink-0" />
                    Volver a Lista
                  </>
                ) : (
                  "Cancelar"
                )}
              </Button>
              {cobranzaGuardada && (
                <Button variant="outline" className="h-10 min-h-10 bg-transparent" onClick={handleNuevaCobranza}>
                  <Plus className="mr-2 h-4 w-4 shrink-0" />
                  Nueva Cobranza
                </Button>
              )}
              {cobranzaGuardada && facturaData && (
                <Button
                  type="button"
                  onClick={persistirCorreccionNumeroFactura}
                  disabled={guardandoCorreccionFactura || saving || cobranzaIdsUltimoCobro.length === 0}
                  title="Si la impresora atascó y usó otro número, corríjalo arriba y registre el cambio aquí."
                  className="h-10 min-h-10 border-0 bg-primary/75 px-4 text-primary-foreground shadow-sm hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Pencil className="mr-2 h-4 w-4 shrink-0" />
                  {guardandoCorreccionFactura ? "Actualizando…" : "Actualizar N° Factura"}
                </Button>
              )}
              {ventaData?.forma_pago !== "Contado" && (
                <Button
                  variant="outline"
                  className="h-10 min-h-10 bg-transparent"
                  onClick={imprimirEstadoCuenta}
                  disabled={!clienteData || !ventaData || cargandoEstadoCuenta}
                  title="Incluye cuotas pagadas (fecha y estado) y pendientes"
                >
                  <FileText className="mr-2 h-4 w-4 shrink-0" />
                  {cargandoEstadoCuenta ? "Generando…" : "Estado de Cuenta"}
                </Button>
              )}
              {!cobranzaGuardada && (
                <Button className="h-10 min-h-10" onClick={handleGuardar} disabled={saving || cuotasSeleccionadas.length === 0}>
                  <Save className="mr-2 h-4 w-4 shrink-0" />
                  {saving ? "Guardando..." : "Guardar"}
                </Button>
              )}
            </div>
            {cobranzaGuardada && facturaData && (
              <div className="flex w-full shrink-0 sm:w-auto sm:justify-end">
                <Button variant="default" className="h-10 min-h-10 w-full sm:w-auto" onClick={imprimirFactura}>
                  <Printer className="mr-2 h-4 w-4 shrink-0" />
                  Imprimir Factura
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
