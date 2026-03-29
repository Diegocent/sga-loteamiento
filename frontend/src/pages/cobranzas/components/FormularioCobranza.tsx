"use client"

import { useState } from "react"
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
import { saldoTotalOperacion } from "@/lib/cobranzaSaldo"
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
      const baseGravada = totalContado * 0.3
      const iva = baseGravada * (ivaPct / 100)
      const itemContado =
        itemContadoApi ||
        ({
          id: "contado",
          es_contado: true,
          numero_cuota: "Contado",
          fecha_vencimiento: venta?.fecha || null,
          capital: totalContado - iva,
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

    setDatosPago((prev) => ({
      ...prev,
      concepto: conceptoParts.length > 0 ? (conceptoParts[0] === "Pago al contado" ? "Pago al contado" : `Pago de cuota/s: ${conceptoParts.join("; ")}`) : "",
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
    const iva = baseGravada * (ivaPorcentaje / 100)
    let iva5 = 0,
      iva10 = 0,
      baseGravada5 = 0,
      baseGravada10 = 0
    if (ivaPorcentaje === 5) {
      iva5 = iva
      baseGravada5 = baseGravada
    } else {
      iva10 = iva
      baseGravada10 = baseGravada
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
    if (cuotasSeleccionadas.length === 0 && !esVentaContado) {
      showNotification("error", "Debe seleccionar al menos un ítem (Pago al contado, entrega, refuerzo o cuotas)")
      return
    }

    if (!datosPago.cobrador_id) {
      showNotification("error", "Debe seleccionar un cobrador")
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

    if (datosPago.tipo_pago === "adelantado" && itemsCuotasMensuales.length > 0) {
      if (!datosPago.monto_adelantado || datosPago.monto_adelantado <= 0) {
        showNotification("error", "Debe ingresar un monto adelantado válido")
        return
      }
      const proximaCuota = itemsCuotasMensuales[0]
      if (!proximaCuota) {
        showNotification("error", "No hay cuotas pendientes para aplicar el pago adelantado")
        return
      }
      const saldoCuota =
        proximaCuota.saldo !== null && proximaCuota.saldo !== undefined ? proximaCuota.saldo : proximaCuota.total
      const montoMaximoCuota = Math.min(saldoCuota || 0, proximaCuota.total || 0)
      const montoMaximo = Math.min(montoMaximoCuota, nuevoSaldoBase)
      if (datosPago.monto_adelantado > montoMaximo) {
        showNotification(
          "error",
          `El monto adelantado no puede ser mayor a ${formatCurrency(montoMaximo)} (nuevo saldo disponible)`
        )
        return
      }
    }

    setConfirmGuardarOpen(true)
  }

  const ejecutarGuardar = async () => {
    const esVentaContado = (ventaData?.forma_pago || "").toLowerCase() === "contado"
    if (cuotasSeleccionadas.length === 0 && !esVentaContado) {
      setConfirmGuardarOpen(false)
      showNotification("error", "Debe seleccionar al menos un ítem (Entrega o cuotas)")
      return
    }

    if (!datosPago.cobrador_id) {
      setConfirmGuardarOpen(false)
      showNotification("error", "Debe seleccionar un cobrador")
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

    if (datosPago.tipo_pago === "adelantado" && itemsCuotasMensuales.length > 0) {
      if (!datosPago.monto_adelantado || datosPago.monto_adelantado <= 0) {
        setConfirmGuardarOpen(false)
        showNotification("error", "Debe ingresar un monto adelantado válido")
        return
      }
      const proximaCuota = itemsCuotasMensuales[0]
      if (!proximaCuota) {
        setConfirmGuardarOpen(false)
        showNotification("error", "No hay cuotas pendientes para aplicar el pago adelantado")
        return
      }
      const saldoCuota =
        proximaCuota.saldo !== null && proximaCuota.saldo !== undefined ? proximaCuota.saldo : proximaCuota.total
      const montoMaximoCuota = Math.min(saldoCuota || 0, proximaCuota.total || 0)
      const montoMaximo = Math.min(montoMaximoCuota, nuevoSaldoBase)
      if (datosPago.monto_adelantado > montoMaximo) {
        setConfirmGuardarOpen(false)
        showNotification(
          "error",
          `El monto adelantado no puede ser mayor a ${formatCurrency(montoMaximo)} (nuevo saldo disponible)`,
        )
        return
      }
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
          total_cobrar: totalCobrarCuotas,
        }
        if (datosPago.tipo_pago === "adelantado" && datosPago.monto_adelantado > 0) {
          payload.monto_adelantado = datosPago.monto_adelantado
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

      // Construir facturaData: si hubo entrega, pago contado y/o cuotas
      const itemsFactura: any[] = []
      let subtotalFactura = 0
      let totalFactura = 0

      if (cobranzaContado) {
        const totalCobrado = cobranzaContado.total_cobrado || cobranzaContado.subtotal || 0
        itemsFactura.push(
          buildFacturaItemDesdeCobranza(totalCobrado, "Pago al contado", ivaPorcentajeVenta)
        )
        subtotalFactura += cobranzaContado.subtotal || 0
        totalFactura += totalCobrado
      }

      if (cobranzaEntrega) {
        const totalCobrado = cobranzaEntrega.total_cobrado || cobranzaEntrega.subtotal || 0
        itemsFactura.push(
          buildFacturaItemDesdeCobranza(totalCobrado, "Entrega", ivaPorcentajeVenta)
        )
        subtotalFactura += cobranzaEntrega.subtotal || 0
        totalFactura += totalCobrado
      }

      if (responseMulti?.recibos && responseMulti.recibos.length > 0) {
        const cobranza = responseMulti.recibos[0]
        const itemsCuotas = itemsCuotasMensuales.map((cuota) => {
          const capital = Number(cuota.capital) || 0
          const interes = Number(cuota.interes) || 0
          const iva = Number(cuota.iva) || 0
          const precioUnitario = capital + interes + iva
          const exentas = precioUnitario * 0.70
          const baseGravada = precioUnitario * 0.30
          const baseGravadaCapital = baseGravada - interes
          let iva5 = 0,
            iva10 = 0,
            baseGravada5 = 0,
            baseGravada10 = 0
          if (ivaPorcentajeVenta === 5) {
            iva5 = baseGravadaCapital * 0.05
            baseGravada5 = baseGravadaCapital
            if (interes > 0) {
              iva10 = interes * 0.10
              baseGravada10 = interes
            }
          } else {
            iva10 = baseGravadaCapital * 0.10 + interes * 0.10
            baseGravada10 = baseGravada
          }
          return {
            descripcion: `Cuota ${cuota.numero_cuota} - ${datosPago.concepto || ""}`,
            cantidad: 1,
            precioUnitario,
            exentas,
            iva5,
            iva10,
            baseGravada5,
            baseGravada10,
          }
        })
        itemsFactura.push(...itemsCuotas)
        if (datosPago.tipo_pago === "adelantado" && datosPago.monto_adelantado > 0) {
          const precioAdelantado = Number(datosPago.monto_adelantado)
          const exentasAdelantado = precioAdelantado * 0.70
          const baseGravadaAdelantado = precioAdelantado * 0.30
          const ivaAdelantado = baseGravadaAdelantado * (ivaPorcentajeVenta / 100)
          itemsFactura.push({
            descripcion: "Pago adelantado",
            cantidad: 1,
            precioUnitario: precioAdelantado,
            exentas: exentasAdelantado,
            iva5: ivaPorcentajeVenta === 5 ? ivaAdelantado : 0,
            iva10: ivaPorcentajeVenta === 10 ? ivaAdelantado : 0,
            baseGravada5: ivaPorcentajeVenta === 5 ? baseGravadaAdelantado : 0,
            baseGravada10: ivaPorcentajeVenta === 10 ? baseGravadaAdelantado : 0,
          })
        }
        subtotalFactura += cobranza.subtotal || 0
        totalFactura += cobranza.total_cobrado || 0
      }

      for (const cob of cobranzasRefuerzo) {
        const totalCobrado = cob.total_cobrado || cob.subtotal || 0
        const conceptoR = cob.concepto || "Refuerzo"
        itemsFactura.push(buildFacturaItemDesdeCobranza(totalCobrado, conceptoR, ivaPorcentajeVenta))
        subtotalFactura += cob.subtotal || 0
        totalFactura += totalCobrado
      }

      const cobranzaRef =
        cobranzaContado || cobranzaEntrega || responseMulti?.recibos?.[0] || cobranzasRefuerzo[0]
      if (itemsFactura.length > 0 && cobranzaRef) {
        const iva5Total = itemsFactura.reduce((sum, item) => sum + (item.iva5 || 0), 0)
        const iva10Total = itemsFactura.reduce((sum, item) => sum + (item.iva10 || 0), 0)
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
          subtotal: subtotalFactura,
          iva5: iva5Total,
          iva10: iva10Total,
          totalIva: iva5Total + iva10Total,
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
