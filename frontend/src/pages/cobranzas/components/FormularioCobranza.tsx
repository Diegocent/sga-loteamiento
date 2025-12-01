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
      (acc, cuota) => ({
        cuotas: acc.cuotas + 1,
        capital: acc.capital + cuota.capital,
        iva: acc.iva + cuota.iva,
        interes: acc.interes + cuota.interes,
        total: acc.total + cuota.total,
      }),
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

  const handleGuardar = async () => {
    if (cuotasSeleccionadas.length === 0) {
      alert("Debe seleccionar al menos una cuota")
      return
    }

    if (!datosPago.cobrador_id) {
      alert("Debe seleccionar un cobrador")
      return
    }

    try {
      setSaving(true)

      // Si es pago adelantado, enviar como tal
      if (datosPago.tipo_pago === "adelantado") {
        // Lógica para pago adelantado - se puede implementar un endpoint específico
        const payload = {
          cliente_id: clienteData.id,
          monto_adelantado: datosPago.monto_adelantado,
          fecha_cobro: datosPago.fecha_cobro,
          cobrador_id: Number.parseInt(datosPago.cobrador_id),
          concepto: "Pago adelantado",
        }

        // Llamar endpoint para pago adelantado (puede ser el mismo que registrar-multiple)
        await apiService.createCobranza({
          ...payload,
          cuota_id: cuotasSeleccionadas[0].id, // La primera cuota disponible
          importe_cuota: datosPago.monto_adelantado,
          iva_cobrado: 0,
          interes_cobrado: 0,
        })
      } else {
        // Pago normal de cuotas seleccionadas
        await apiService.registrarCobranzasMultiples({
          cuotas_ids: cuotasSeleccionadas.map((c) => c.id),
        })
      }

      alert("Cobranza registrada exitosamente")
      onSuccess()
    } catch (error: any) {
      console.error("Error guardando cobranza:", error)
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
