"use client"

import { useState } from "react"
import { BusquedaRapida } from "./BusquedaRapida"
import { DatosPago } from "./DatosPago"
import { DesgloseImportes } from "./DesgloseImportes"
import { Button } from "@/components/ui/button"
import { Save, Printer, FileText } from "lucide-react"
import { apiService } from "@/services/api"
import { generarEstadoCuenta, generarPlanillaCaja } from "@/lib/pdfGenerator"
import { formatCurrency } from "@/lib/utils"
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

    const conceptoParts = cuotasUnicas.map((c) => {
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

    if (datosPago.tipo_pago === "adelantado") {
      if (!datosPago.monto_adelantado || datosPago.monto_adelantado <= 0) {
      alert("Debe ingresar un monto adelantado válido")
      return
      }
      
      // Obtener la próxima cuota pendiente para validaciones
      const proximaCuota = ventaData?.cuotas?.find((c: any) => 
        c.estado === 'Pendiente' || c.estado === 'Vencida'
      ) || cuotasSeleccionadas[0]
      
      if (!proximaCuota) {
        alert("No hay cuotas pendientes para aplicar el pago adelantado")
        return
      }
      
      const saldoCuota = proximaCuota.saldo !== null && proximaCuota.saldo !== undefined 
        ? proximaCuota.saldo 
        : proximaCuota.total
      const montoMaximoCuota = Math.min(saldoCuota || 0, proximaCuota.total || 0)
      
      // El monto máximo es el menor entre el saldo de la cuota y el nuevo saldo base (sin adelanto)
      // La validación es: monto_adelantado <= nuevo_saldo_base
      const montoMaximo = Math.min(montoMaximoCuota, nuevoSaldoBase)
      
      if (datosPago.monto_adelantado > montoMaximo) {
        alert(`El monto adelantado no puede ser mayor a ${formatCurrency(montoMaximo)} (nuevo saldo disponible)`)
        return
      }
    }

    try {
      setSaving(true)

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

      const totalesCalculados = calcularTotales()
      
      // Preparar payload unificado (puede incluir pago adelantado)
      const payload: any = {
          cuotas: cuotasPayload,
          fecha_cobro: datosPago.fecha_cobro,
          cobrador_id: cobradorId,
          concepto: datosPago.concepto,
          cliente_id: clienteData.id,
          venta_id: ventaData?.id,
        total_cobrar: totalesCalculados.totalCobrar,  // Siempre enviar el total de las cuotas seleccionadas
      }
      
      // Si es pago adelantado, agregar el monto adelantado (se sumará al total en el backend)
      if (datosPago.tipo_pago === "adelantado" && datosPago.monto_adelantado > 0) {
        payload.monto_adelantado = datosPago.monto_adelantado
      }
      
      await apiService.registrarCobranzasMultiples(payload)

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
  
  // Calcular saldo total actual sumando los saldos de todas las cuotas pendientes
  // Si una cuota tiene saldo === null, usar el total de esa cuota
  const calcularSaldoTotalActual = () => {
    if (!ventaData?.cuotas || ventaData.cuotas.length === 0) {
      return 0
    }
    return ventaData.cuotas.reduce((suma: number, cuota: any) => {
      // Solo considerar cuotas pendientes o vencidas
      if (cuota.estado !== 'Pendiente' && cuota.estado !== 'Vencida') {
        return suma
      }
      // Si el saldo es null o undefined, usar el total de la cuota
      const saldoCuota = cuota.saldo !== null && cuota.saldo !== undefined 
        ? cuota.saldo 
        : (cuota.total || 0)
      return suma + (saldoCuota || 0)
    }, 0)
  }
  
  const saldoTotalActual = calcularSaldoTotalActual()
  const totalDescuentos = descuentos.descuento_capital + descuentos.descuento_interes
  
  // Calcular totalCobrar sin adelanto para el nuevo saldo base
  const subtotalSinAdelanto = 
    totales.capital +
    totales.interes +
    descuentos.otros_cargos -
    descuentos.descuento_capital -
    descuentos.descuento_interes
  const totalCobrarSinAdelanto = subtotalSinAdelanto + totales.iva
  
  // Nuevo saldo base (sin adelanto) para validación
  // Nuevo saldo = saldo total actual - total a cobrar (sin adelanto) - descuentos
  const nuevoSaldoBase = Math.max(0, saldoTotalActual - totalCobrarSinAdelanto - totalDescuentos)
  
  // Nuevo saldo final (con adelanto incluido en totalCobrar)
  // Nuevo saldo = saldo total actual - total a cobrar (con adelanto) - descuentos
  const nuevoSaldo = Math.max(0, saldoTotalActual - totales.totalCobrar - totalDescuentos)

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
