"use client"

import { useState, useEffect, useMemo } from "react"
import { BusquedaRapida } from "./BusquedaRapida"
import { DatosPago } from "./DatosPago"
import { DesgloseImportes } from "./DesgloseImportes"
import { Button } from "@/components/ui/button"
import { Save, Printer, FileText } from "lucide-react"
import { apiService } from "@/services/api"
import { useAuthStore } from "@/store/authStore"
import { generarEstadoCuenta, generarPlanillaCaja } from "@/lib/pdfGenerator"
import { generarFacturaPreimpresa } from "@/lib/facturaGenerator"
import { formatCurrency } from "@/lib/utils"
import { getApiErrorMessage } from "@/lib/apiError"
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog"
import { getSiguienteCuotaParaAdelanto, saldoTotalOperacion } from "@/lib/cobranzaSaldo"
import { ivaDesdeMontoLinea70_30 } from "@/lib/ivaCuotas"
import type { CuotaSeleccionada, DatosPagoForm } from "@/types/cobranza"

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
    tipo_pago: "normal",
    monto_adelantado: 0,
  })
  const [facturaData, setFacturaData] = useState<any>(null)
  const [cobranzaGuardada, setCobranzaGuardada] = useState(false)
  const [descuentos, setDescuentos] = useState({
    descuento_capital: 0,
    descuento_interes: 0,
    otros_cargos: 0,
  })
  const [clienteData, setClienteData] = useState<any>(null)
  const [ventaData, setVentaData] = useState<any>(null)
  const [saving, setSaving] = useState(false)
  const [confirmGuardarOpen, setConfirmGuardarOpen] = useState(false)

  // Actualiza el concepto automáticamente si cambia el monto adelantado o las cuotas seleccionadas
  useEffect(() => {
    const monthNames = [
      "enero",
      "febrero",
      "marzo",
      "abril",
      "mayo",
      "junio",
      "julio",
      "agosto",
      "septiembre",
      "octubre",
      "noviembre",
      "diciembre",
    ];
    const conceptoParts = cuotasSeleccionadas.map((c: any) => {
      if (c.id === "entrega" || c.es_entrega) return "Entrega";
      if (c.id === "contado" || c.es_contado) return "Pago al contado";
      if (c.es_refuerzo) return String(c.numero_cuota || "Refuerzo");
      let monthName = "";
      let year = "";
      if (c.fecha_vencimiento) {
        const date = new Date(c.fecha_vencimiento);
        const monthIndex = date.getMonth();
        const raw = monthNames[monthIndex] || "";
        monthName = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : "";
        year = date.getFullYear().toString();
      }
      return `nro ${c.numero_cuota} - mes ${monthName} ${year}`;
    });
    let conceptoFinal = "";
    if (conceptoParts.length > 0) {
      if (conceptoParts[0] === "Pago al contado") {
        conceptoFinal = "Pago al contado";
      } else {
        conceptoFinal = `Pago de cuota/s: ${conceptoParts.join("; ")}`;
        if (datosPago.monto_adelantado && Number(datosPago.monto_adelantado) > 0 && cuotasSeleccionadas.length > 0) {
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
          const infoAd = getSiguienteCuotaParaAdelanto(ventaData?.cuotas, itemsMensuales)
          const nroObjetivo = infoAd?.cuota?.numero_cuota
          if (nroObjetivo != null) {
            conceptoFinal += ` - adelanto cuota ${nroObjetivo}`
          }
        }
      }
    }
    setDatosPago((prev) => ({
      ...prev,
      concepto: conceptoFinal,
    }));
  }, [datosPago.monto_adelantado, cuotasSeleccionadas, ventaData?.cuotas]);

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
      tipo_pago: "normal",
      monto_adelantado: 0,
    }))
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
      setDatosPago((prev) => ({
        ...prev,
        concepto: "Pago al contado",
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

    // Generar concepto automáticamente usando las cuotas únicas
    const monthNames = [
      "enero",
      "febrero",
      "marzo",
      "abril",
      "mayo",
      "junio",
      "julio",
      "agosto",
      "septiembre",
      "octubre",
      "noviembre",
      "diciembre",
    ]

    const conceptoParts = cuotasUnicas.map((c: any) => {
      if (c.id === "entrega" || c.es_entrega) return "Entrega"
      if (c.id === "contado" || c.es_contado) return "Pago al contado"
      if (c.es_refuerzo) return String(c.numero_cuota || "Refuerzo")
      let monthName = ""
      let year = ""
      if (c.fecha_vencimiento) {
        const date = new Date(c.fecha_vencimiento)
        const monthIndex = date.getMonth()
        const raw = monthNames[monthIndex] || ""
        monthName = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : ""
        year = date.getFullYear().toString()
      }
      return `nro ${c.numero_cuota} - mes ${monthName} ${year}`
    })

    // Ajuste: Si hay monto adelantado y al menos una cuota seleccionada, agregar el adelanto al concepto
    let conceptoFinal = ""
    if (conceptoParts.length > 0) {
      if (conceptoParts[0] === "Pago al contado") {
        conceptoFinal = "Pago al contado"
      } else {
        conceptoFinal = `Pago de cuota/s: ${conceptoParts.join("; ")}`
        if (datosPago.monto_adelantado && Number(datosPago.monto_adelantado) > 0 && cuotasUnicas.length > 0) {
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
          const infoAd = getSiguienteCuotaParaAdelanto(ventaData?.cuotas, itemsMensuales)
          const nroObjetivo = infoAd?.cuota?.numero_cuota
          if (nroObjetivo != null) {
            conceptoFinal += ` - adelanto cuota ${nroObjetivo}`
          }
        }
      }
    }
    setDatosPago((prev) => ({
      ...prev,
      concepto: conceptoFinal,
    }))
  }

  const calcularTotales = () => {
    const totalesBase = cuotasSeleccionadas.reduce(
      (acc, cuota) => {
        const capital = Number(cuota.capital) || 0
        const iva = Number(cuota.iva) || 0
        const interes = Number(cuota.interes) || 0
        const total = Number(cuota.total) || capital + iva + interes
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

    const subtotal =
      totalesBase.capital +
      totalesBase.interes +
      descuentos.otros_cargos -
      descuentos.descuento_capital -
      descuentos.descuento_interes
    let totalCobrar = subtotal + totalesBase.iva
    
    // Si es pago adelantado, sumar el monto adelantado al total a cobrar
    if (datosPago.tipo_pago === "adelantado") {
      totalCobrar += Number(datosPago.monto_adelantado) || 0
    }

    return {
      ...totalesBase,
      subtotal,
      totalCobrar,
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
    const subSinAd =
      t.capital +
      t.interes +
      descuentos.otros_cargos -
      descuentos.descuento_capital -
      descuentos.descuento_interes
    const totalSinAdelanto = subSinAd + t.iva
    const nuevoSaldoB = Math.max(0, saldoTotalOperacion(ventaData) - totalSinAdelanto)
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
  const buildFacturaItemDesdeCobranza = (totalCobrado: number, descripcion: string, ivaPorcentaje: number) => {
    const exentas = totalCobrado * 0.70
    const baseGravada = totalCobrado * 0.30
    const iva = ivaDesdeMontoLinea70_30(totalCobrado, ivaPorcentaje)
    let iva5 = 0,
      iva10 = 0,
      baseGravada5 = 0,
      baseGravada10 = 0
    if (ivaPorcentaje === 5) {
      iva5 = iva
      baseGravada5 = baseGravada - iva
    } else {
      iva10 = iva
      baseGravada10 = baseGravada - iva
    }
    return {
      descripcion,
      cantidad: 1,
      precioUnitario: totalCobrado,
      exentas,
      iva5,
      iva10,
      baseGravada5,
      baseGravada10,
    }
  }

  const handleGuardar = async () => {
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
    const itemsCuotasMensuales = esVentaContado ? [] : cuotasSeleccionadas.filter((c: any) => !esEntrega(c) && !esRefuerzo(c) && !esContado(c))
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
    const itemsCuotasMensuales = esVentaContado ? [] : cuotasSeleccionadas.filter((c: any) => !esEntrega(c) && !esRefuerzo(c) && !esContado(c))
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
      let cobranzaEntrega: any = null
      let cobranzaContado: any = null
      let responseMulti: any = null
      const cobranzasRefuerzo: any[] = []

      if (contadoItems.length > 0 && ventaData?.id) {
        const itemContado = contadoItems[0]
        const payloadContado = {
          tipo_cobranza: "contado",
          venta_id: ventaData.id,
          fecha_cobro: datosPago.fecha_cobro,
          cobrador_id: cobradorId,
          concepto: "Pago al contado",
          importe_cuota: Number(itemContado.total) || Number(ventaData.precio_neto) || Number(ventaData.precio) || 0,
          iva_cobrado: Number(itemContado.iva) || 0,
          interes_cobrado: 0,
          otros_cargos: 0,
          descuento_capital: 0,
          descuento_interes: 0,
        }
        cobranzaContado = await apiService.createCobranza(payloadContado)
      }

      if (entregaItems.length > 0 && ventaData?.id) {
        const itemEntrega = entregaItems[0]
        const payloadEntrega = {
          tipo_cobranza: "entrega",
          venta_id: ventaData.id,
          fecha_cobro: datosPago.fecha_cobro,
          cobrador_id: cobradorId,
          concepto: "Entrega",
          importe_cuota: Number(itemEntrega.total) || Number(ventaData.monto_entrega) || 0,
          iva_cobrado: Number(itemEntrega.iva) || 0,
          interes_cobrado: Number(itemEntrega.interes) || 0,
          otros_cargos: 0,
          descuento_capital: 0,
          descuento_interes: 0,
        }
        cobranzaEntrega = await apiService.createCobranza(payloadEntrega)
      }

      if (itemsCuotasMensuales.length > 0) {
        const distribucionCapital = distribuirMonto(descuentos.descuento_capital, itemsCuotasMensuales, "capital")
        const distribucionInteres = distribuirMonto(descuentos.descuento_interes, itemsCuotasMensuales, "interes")
        const cuotasPayload = itemsCuotasMensuales.map((cuota, index) => ({
          cuota_id: cuota.id,
          capital: Number(cuota.capital) || 0,
          interes: Number(cuota.interes) || 0,
          iva: Number(cuota.iva) || 0,
          otros_cargos: index === 0 ? descuentos.otros_cargos || 0 : 0,
          descuento_capital: distribucionCapital[index] || 0,
          descuento_interes: distribucionInteres[index] || 0,
        }))
        const montoAdelantoNum =
          datosPago.tipo_pago === "adelantado" ? Number(datosPago.monto_adelantado) || 0 : 0
        const totalCobrarCuotas =
          itemsCuotasMensuales.reduce((s, c) => s + (Number(c.total) || 0), 0) -
          descuentos.descuento_capital -
          descuentos.descuento_interes +
          descuentos.otros_cargos
        const payload: any = {
          cuotas: cuotasPayload,
          fecha_cobro: datosPago.fecha_cobro,
          cobrador_id: cobradorId,
          concepto: datosPago.concepto,
          cliente_id: clienteData.id,
          venta_id: ventaData?.id,
          total_cobrar: totalCobrarCuotas + montoAdelantoNum,
          tipo_pago: datosPago.tipo_pago,
        }
        if (montoAdelantoNum > 0) {
          payload.monto_adelantado = montoAdelantoNum
        }
        responseMulti = await apiService.registrarCobranzasMultiples(payload)
      }

      if (refuerzoItems.length > 0 && ventaData?.id) {
        for (const item of refuerzoItems) {
          const payloadRef = {
            tipo_cobranza: "refuerzo",
            venta_id: ventaData.id,
            fecha_cobro: datosPago.fecha_cobro,
            cobrador_id: cobradorId,
            importe_cuota: Number(item.total) || 0,
            iva_cobrado: 0,
            interes_cobrado: 0,
            otros_cargos: 0,
            descuento_capital: 0,
            descuento_interes: 0,
          }
          const cob = await apiService.createCobranza(payloadRef)
          cobranzasRefuerzo.push(cob)
        }
      }


      // NUEVO: Un solo item en la factura, con el mismo concepto que la pantalla
      const totalFactura =
        (cobranzaContado?.total_cobrado || cobranzaContado?.subtotal || 0) +
        (cobranzaEntrega?.total_cobrado || cobranzaEntrega?.subtotal || 0) +
        (responseMulti?.recibos?.[0]?.total_cobrado || responseMulti?.recibos?.[0]?.subtotal || 0) +
        cobranzasRefuerzo.reduce((sum, cob) => sum + (cob.total_cobrado || cob.subtotal || 0), 0)

      // Calcular IVA y bases igual que antes, pero para el total
      const exentas = totalFactura * 0.70
      const baseGravada = totalFactura * 0.30
      const iva = ivaDesdeMontoLinea70_30(totalFactura, Number(ivaPorcentajeVenta) || 5)
      const itemsFactura = [
        {
          descripcion: datosPago.concepto || "Pago de cuota/s",
          cantidad: 1,
          precioUnitario: totalFactura,
          exentas,
          iva5: ivaPorcentajeVenta === 5 ? iva : 0,
          iva10: ivaPorcentajeVenta === 10 ? iva : 0,
          baseGravada5: ivaPorcentajeVenta === 5 ? baseGravada - iva : 0,
          baseGravada10: ivaPorcentajeVenta === 10 ? baseGravada - iva : 0,
        },
      ]
      const cobranzaRef = cobranzaContado || cobranzaEntrega || responseMulti?.recibos?.[0] || cobranzasRefuerzo[0]
      if (itemsFactura.length > 0 && cobranzaRef) {
        setFacturaData({
          numeroFactura: cobranzaRef.numero_factura || cobranzaRef.numero_recibo || "",
          fechaEmision: datosPago.fecha_cobro,
          cliente: {
            nombre: clienteData?.nombre || "",
            apellido: clienteData?.apellido || "",
            cedula: clienteData?.ci || "",
            direccion: clienteData?.direccion || "",
            telefono: clienteData?.telefono || "",
          },
          items: itemsFactura,
          subtotal: totalFactura,
          iva5: ivaPorcentajeVenta === 5 ? iva : 0,
          iva10: ivaPorcentajeVenta === 10 ? iva : 0,
          totalIva: iva,
          total: totalFactura,
        })
        setCobranzaGuardada(true)
      }

      // Refrescar venta desde el servidor (entrega cobrada, refuerzos, cuotas) para PDF y próximos cobros
      try {
        const lote = ventaData?.lote
        if (lote?.fraccion_id != null && lote.id != null) {
          const resp = await apiService.getCuotasVencidas(
            Number(lote.fraccion_id),
            lote.manzana ?? "",
            Number(lote.id),
          ) as any
          if (resp.venta) {
            const vUp = resp.venta
            if (!vUp.cuotas && resp.cuotas) vUp.cuotas = resp.cuotas
            setVentaData(vUp)
          }
          if (resp.cliente) setClienteData(resp.cliente)
          setCuotasSeleccionadas([])
        }
      } catch {
        // Si falla el refresco, el usuario puede volver a buscar el lote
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
    
    await generarFacturaPreimpresa(facturaData)
  }

  const [cargandoEstadoCuenta, setCargandoEstadoCuenta] = useState(false)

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

  const totales = calcularTotales()
  
  const saldoTotalActual = saldoTotalOperacion(ventaData)
  // Calcular totalCobrar sin adelanto para el nuevo saldo base
  const subtotalSinAdelanto = 
    totales.capital +
    totales.interes +
    descuentos.otros_cargos -
    descuentos.descuento_capital -
    descuentos.descuento_interes
  const totalCobrarSinAdelanto = subtotalSinAdelanto + totales.iva
  
  // Nuevo saldo base (sin adelanto) para validación
  const nuevoSaldoBase = Math.max(0, saldoTotalActual - totalCobrarSinAdelanto)
  
  // Nuevo saldo final (con adelanto incluido en totalCobrar)
  const nuevoSaldo = Math.max(0, saldoTotalActual - totales.totalCobrar)

  const adelantoMeta = useMemo(() => {
    const esVentaContado = (ventaData?.forma_pago || "").toLowerCase() === "contado"
    if (esVentaContado || datosPago.tipo_pago !== "adelantado") {
      return { nro: null as number | null, max: 0 }
    }
    const items = cuotasSeleccionadas.filter((c: any) => !esEntrega(c) && !esRefuerzo(c) && !esContado(c))
    const info = getSiguienteCuotaParaAdelanto(ventaData?.cuotas, items)
    if (!info) return { nro: null, max: 0 }
    const t = calcularTotales()
    const subSinAd =
      t.capital +
      t.interes +
      descuentos.otros_cargos -
      descuentos.descuento_capital -
      descuentos.descuento_interes
    const totalSinAdelanto = subSinAd + t.iva
    const nuevoSaldoB = Math.max(0, saldoTotalOperacion(ventaData) - totalSinAdelanto)
    return {
      nro: info.cuota?.numero_cuota != null ? Number(info.cuota.numero_cuota) : null,
      max: Math.min(info.saldo, nuevoSaldoB),
    }
  }, [ventaData, cuotasSeleccionadas, datosPago.tipo_pago, datosPago.monto_adelantado, descuentos])

  return (
    <div className="space-y-6">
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

      <BusquedaRapida onBusquedaExitosa={handleBusquedaExitosa} showNotification={showNotification} />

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
          />

          <DesgloseImportes 
            totales={totales} 
            descuentos={descuentos} 
            onDescuentosChange={setDescuentos} 
            ventaData={ventaData}
            cuotasSeleccionadas={cuotasSeleccionadas}
            montoAdelantado={datosPago.tipo_pago === "adelantado" ? Number(datosPago.monto_adelantado) || 0 : 0}
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="flex-1 bg-transparent" onClick={cobranzaGuardada ? onSuccess : onCancel} disabled={saving}>
              {cobranzaGuardada ? "Volver a Lista" : "Cancelar"}
            </Button>
            {cobranzaGuardada && facturaData && (
              <Button
                variant="default"
                className="flex-1"
                onClick={imprimirFactura}
              >
                <Printer className="mr-2 h-4 w-4" />
                Imprimir Factura
              </Button>
            )}
            {ventaData?.forma_pago !== 'Contado' && (
              <Button
                variant="outline"
                className="flex-1 bg-transparent"
                onClick={imprimirEstadoCuenta}
                disabled={!clienteData || !ventaData || cargandoEstadoCuenta}
                title="Incluye cuotas pagadas (fecha y estado) y pendientes"
              >
                <FileText className="mr-2 h-4 w-4" />
                {cargandoEstadoCuenta ? "Generando…" : "Estado de Cuenta"}
              </Button>
            )}
            {!cobranzaGuardada && (
            <Button className="flex-1" onClick={handleGuardar} disabled={saving || cuotasSeleccionadas.length === 0}>
                <Save className="mr-2 h-4 w-4" />
                {saving ? "Guardando..." : "Guardar"}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
