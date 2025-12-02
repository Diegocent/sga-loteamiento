"use client"

import { useState } from "react"
import { BusquedaRapida } from "./BusquedaRapida"
import { DatosPago } from "./DatosPago"
import { DesgloseImportes } from "./DesgloseImportes"
import { Button } from "@/components/ui/button"
import { Save, Printer, FileText } from "lucide-react"
import { apiService } from "@/services/api"
import { generarEstadoCuenta, generarPlanillaCaja } from "@/lib/pdfGenerator"
import type { CuotaSeleccionada, DatosPagoForm } from "@/types/cobranza"

interface FormularioCobranzaProps {
  onCancel: () => void
  onSuccess: () => void
}

export function FormularioCobranza({ onCancel, onSuccess }: FormularioCobranzaProps) {
  const [clienteCargado, setClienteCargado] = useState(false)
  const [cuotasSeleccionadas, setCuotasSeleccionadas] = useState<CuotaSeleccionada[]>([])
  const [datosPago, setDatosPago] = useState<DatosPagoForm>({
    fecha_cobro: new Date().toISOString().split("T")[0],
    cobrador_id: "",
    concepto: "",
    tipo_pago: "normal",
    monto_adelantado: 0,
  })
  const [descuentos, setDescuentos] = useState({
    descuento_capital: 0,
    descuento_interes: 0,
    otros_cargos: 0,
  })
  const [clienteData, setClienteData] = useState<any>(null)
  const [ventaData, setVentaData] = useState<any>(null)
  const [saving, setSaving] = useState(false)

  const handleBusquedaExitosa = (cuotas: any[], cliente: any, venta: any) => {
    setClienteCargado(true)
    setClienteData(cliente)
    setVentaData(venta)
  }

  const handleSeleccionCuotas = (cuotas: CuotaSeleccionada[]) => {
    setCuotasSeleccionadas(cuotas)

    // Generar concepto automáticamente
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

    const conceptoParts = cuotas.map((c) => {
      let monthName = ""
      if (c.fecha_vencimiento) {
        const date = new Date(c.fecha_vencimiento)
        const monthIndex = date.getMonth()
        const raw = monthNames[monthIndex] || ""
        monthName = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : ""
      }
      return `nro ${c.numero_cuota} - mes ${monthName}`
    })

    setDatosPago((prev) => ({
      ...prev,
      concepto: conceptoParts.length > 0 ? `Pago de cuota/s: ${conceptoParts.join("; ")}` : "",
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
    const totalCobrar = subtotal + totalesBase.iva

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

  const handleGuardar = async () => {
    if (cuotasSeleccionadas.length === 0) {
      alert("Debe seleccionar al menos una cuota")
      return
    }

    if (!datosPago.cobrador_id) {
      alert("Debe seleccionar un cobrador")
      return
    }

    const cobradorId = Number.parseInt(datosPago.cobrador_id)
    if (Number.isNaN(cobradorId)) {
      alert("El cobrador seleccionado no es válido")
      return
    }

    if (datosPago.tipo_pago === "adelantado" && (!datosPago.monto_adelantado || datosPago.monto_adelantado <= 0)) {
      alert("Debe ingresar un monto adelantado válido")
      return
    }

    try {
      setSaving(true)

      // Si es pago adelantado, enviar como tal
      if (datosPago.tipo_pago === "adelantado") {
        const payload = {
          cliente_id: clienteData.id,
          monto_adelantado: datosPago.monto_adelantado,
          fecha_cobro: datosPago.fecha_cobro,
          cobrador_id: cobradorId,
          concepto: datosPago.concepto || "Pago adelantado",
        }

        await apiService.registrarPagoAdelantado(payload)
      } else {
        const distribucionCapital = distribuirMonto(descuentos.descuento_capital, cuotasSeleccionadas, "capital")
        const distribucionInteres = distribuirMonto(descuentos.descuento_interes, cuotasSeleccionadas, "interes")

        const cuotasPayload = cuotasSeleccionadas.map((cuota, index) => ({
          cuota_id: cuota.id,
          capital: Number(cuota.capital) || 0,
          interes: Number(cuota.interes) || 0,
          iva: Number(cuota.iva) || 0,
          otros_cargos: index === 0 ? descuentos.otros_cargos || 0 : 0,
          descuento_capital: distribucionCapital[index] || 0,
          descuento_interes: distribucionInteres[index] || 0,
        }))

        await apiService.registrarCobranzasMultiples({
          cuotas: cuotasPayload,
          fecha_cobro: datosPago.fecha_cobro,
          cobrador_id: cobradorId,
          concepto: datosPago.concepto,
          cliente_id: clienteData.id,
          venta_id: ventaData?.id,
        })
      }

      alert("Cobranza registrada exitosamente")
      onSuccess()
    } catch (error: any) {
      alert(`Error al guardar: ${error.message || "Error desconocido"}`)
    } finally {
      setSaving(false)
    }
  }

  const imprimirFactura = () => {
    generarPlanillaCaja({
      numeroPlanilla: 1,
      fecha: new Date().toISOString(),
      cobranzas: cuotasSeleccionadas,
    })
  }

  const imprimirEstadoCuenta = () => {
    generarEstadoCuenta({
      cliente: clienteData,
      cuotas: cuotasSeleccionadas,
    })
  }

  const totales = calcularTotales()

  return (
    <div className="space-y-6">
      <BusquedaRapida onBusquedaExitosa={handleBusquedaExitosa} />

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
          />

          <DesgloseImportes totales={totales} descuentos={descuentos} onDescuentosChange={setDescuentos} ventaData={ventaData}/>

          <div className="flex gap-2">
            <Button variant="outline" className="flex-1 bg-transparent" onClick={onCancel} disabled={saving}>
              Cancelar
            </Button>
            <Button
              variant="outline"
              className="flex-1 bg-transparent"
              onClick={imprimirFactura}
              disabled={cuotasSeleccionadas.length === 0}
            >
              <Printer className="mr-2 h-4 w-4" />
              Imprimir Factura
            </Button>
            <Button
              variant="outline"
              className="flex-1 bg-transparent"
              onClick={imprimirEstadoCuenta}
              disabled={cuotasSeleccionadas.length === 0}
            >
              <FileText className="mr-2 h-4 w-4" />
              Estado de Cuenta
            </Button>
            <Button className="flex-1" onClick={handleGuardar} disabled={saving || cuotasSeleccionadas.length === 0}>
              <Save className="mr-2 h-4 w-4" />
              {saving ? "Guardando..." : "Guardar"}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
