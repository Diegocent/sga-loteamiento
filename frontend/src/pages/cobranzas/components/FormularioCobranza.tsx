"use client"

import { useState } from "react"
import { BusquedaRapida } from "./BusquedaRapida"
import { DatosPago } from "./DatosPago"
import { DesgloseImportes } from "./DesgloseImportes"
import { Button } from "@/components/ui/button"
import { Save, Printer, FileText } from "lucide-react"
import { apiService } from "@/services/api"
import { generarEstadoCuenta, generarPlanillaCaja } from "@/lib/pdfGenerator"
import { generarFacturaPreimpresa } from "@/lib/facturaGenerator"
import { formatCurrency } from "@/lib/utils"
import type { CuotaSeleccionada, DatosPagoForm } from "@/types/cobranza"

interface FormularioCobranzaProps {
  onCancel: () => void
  onSuccess: () => void
  showNotification: (type: "success" | "error", message?: string, title?: string) => void
}

export function FormularioCobranza({ onCancel, onSuccess, showNotification }: FormularioCobranzaProps) {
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
      showNotification("error", "Debe seleccionar al menos una cuota")
      return
    }

    if (!datosPago.cobrador_id) {
      showNotification("error", "Debe seleccionar un cobrador")
      return
    }

    // Si es "oficina", enviar null (el backend lo manejará)
    let cobradorId = null
    if (datosPago.cobrador_id !== "oficina") {
      cobradorId = Number.parseInt(datosPago.cobrador_id)
      if (Number.isNaN(cobradorId)) {
        showNotification("error", "El cobrador seleccionado no es válido")
        return
      }
    }

    if (datosPago.tipo_pago === "adelantado") {
      if (!datosPago.monto_adelantado || datosPago.monto_adelantado <= 0) {
        showNotification("error", "Debe ingresar un monto adelantado válido")
        return
      }
      
      // Obtener la próxima cuota pendiente para validaciones
      const proximaCuota = ventaData?.cuotas?.find((c: any) => 
        c.estado === 'Pendiente' || c.estado === 'Vencida'
      ) || cuotasSeleccionadas[0]
      
      if (!proximaCuota) {
        showNotification("error", "No hay cuotas pendientes para aplicar el pago adelantado")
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
        showNotification("error", `El monto adelantado no puede ser mayor a ${formatCurrency(montoMaximo)} (nuevo saldo disponible)`)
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
      
      const response = await apiService.registrarCobranzasMultiples(payload)

      // Preparar datos para la factura (NO generar todavía, solo guardar los datos)
      if (response.recibos && response.recibos.length > 0) {
        const cobranza = response.recibos[0] // Tomar la primera cobranza (puede haber solo una)
        
        // Preparar datos para la factura
        // Obtener el porcentaje de IVA de la venta (5% o 10%)
        const ivaPorcentajeVenta = ventaData?.iva_porcentaje || 5 // Por defecto 5%
        
        const items = cuotasSeleccionadas.map((cuota) => {
          const capital = Number(cuota.capital) || 0
          const interes = Number(cuota.interes) || 0
          const iva = Number(cuota.iva) || 0
          
          // Precio unitario = capital + interés + IVA (ya viene calculado del backend)
          const precioUnitario = capital + interes + iva
          
          // Exenta = 70% del precio
          const exentas = precioUnitario * 0.70
          
          // Base gravada = 30% del precio total
          const baseGravada = precioUnitario * 0.30
          
          // El interés siempre tiene IVA 10% sobre el interés mismo
          // Pero el interés también está incluido en el precio
          // Necesitamos separar: base gravada del capital (sin interés) y base gravada del interés
          
          // Si hay interés, el interés es parte de la base gravada
          // Base gravada del capital = base gravada total - interés
          const baseGravadaCapital = baseGravada - interes
          
          // Determinar qué columna usar (5% o 10%)
          let iva5 = 0
          let iva10 = 0
          let baseGravada5 = 0
          let baseGravada10 = 0
          
          if (ivaPorcentajeVenta === 5) {
            // Si es 5%, el capital va en columna 5%
            iva5 = baseGravadaCapital * 0.05
            baseGravada5 = baseGravadaCapital
            
            // El interés siempre va en 10%
            if (interes > 0) {
              iva10 = interes * 0.10
              baseGravada10 = interes
            }
          } else {
            // Si es 10%, el capital y el interés van en columna 10%
            // IVA sobre capital = base gravada capital × 10%
            const ivaCapital = baseGravadaCapital * 0.10
            // IVA sobre interés = interés × 10%
            const ivaInteres = interes * 0.10
            iva10 = ivaCapital + ivaInteres
            baseGravada10 = baseGravada
          }
          
          return {
            descripcion: `Cuota ${cuota.numero_cuota} - ${datosPago.concepto || ''}`,
            cantidad: 1,
            precioUnitario: precioUnitario,
            exentas: exentas,
            iva5: iva5,
            iva10: iva10,
            baseGravada5: baseGravada5,
            baseGravada10: baseGravada10
          }
        })

        // Si hay monto adelantado, agregarlo como un item adicional
        if (datosPago.tipo_pago === "adelantado" && datosPago.monto_adelantado > 0) {
          const precioAdelantado = Number(datosPago.monto_adelantado)
          const exentasAdelantado = precioAdelantado * 0.70
          const baseGravadaAdelantado = precioAdelantado * 0.30
          const ivaAdelantado = baseGravadaAdelantado * (ivaPorcentajeVenta / 100)
          
          let iva5Adelantado = 0
          let iva10Adelantado = 0
          let baseGravada5Adelantado = 0
          let baseGravada10Adelantado = 0
          
          if (ivaPorcentajeVenta === 5) {
            iva5Adelantado = ivaAdelantado
            baseGravada5Adelantado = baseGravadaAdelantado
          } else {
            iva10Adelantado = ivaAdelantado
            baseGravada10Adelantado = baseGravadaAdelantado
          }
          
          items.push({
            descripcion: "Pago adelantado",
            cantidad: 1,
            precioUnitario: precioAdelantado,
            exentas: exentasAdelantado,
            iva5: iva5Adelantado,
            iva10: iva10Adelantado,
            baseGravada5: baseGravada5Adelantado,
            baseGravada10: baseGravada10Adelantado
          })
        }

        const subtotal = cobranza.subtotal || 0
        
        // Calcular IVA total: suma de todos los IVA de los items
        const iva5Total = items.reduce((sum, item) => sum + (item.iva5 || 0), 0)
        const iva10Total = items.reduce((sum, item) => sum + (item.iva10 || 0), 0)
        const totalIva = iva5Total + iva10Total
        const total = cobranza.total_cobrado || 0

        // Guardar los datos de la factura para imprimir después
        setFacturaData({
          numeroFactura: cobranza.numero_factura || cobranza.numero_recibo || '',
          fechaEmision: datosPago.fecha_cobro,
          cliente: {
            nombre: clienteData?.nombre || '',
            apellido: clienteData?.apellido || '',
            cedula: clienteData?.ci || '',
            direccion: clienteData?.direccion || '',
            telefono: clienteData?.telefono || ''
          },
          items: items,
          subtotal: subtotal,
          iva5: iva5Total,
          iva10: iva10Total,
          totalIva: totalIva,
          total: total
        })
        
        // Marcar que la cobranza fue guardada (NO cerrar el formulario)
        setCobranzaGuardada(true)
      }

      showNotification("success", "Cobranza registrada exitosamente. Puede imprimir la factura ahora.")
    } catch (error: any) {
      showNotification("error", `Error al guardar: ${error.message || "Error desconocido"}`)
    } finally {
      setSaving(false)
    }
  }

  const imprimirFactura = async () => {
    if (!facturaData) {
      showNotification("error", "No hay datos de factura para imprimir")
      return
    }
    
    await generarFacturaPreimpresa(facturaData)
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

          <div className="flex gap-2">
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
            <Button
              variant="outline"
              className="flex-1 bg-transparent"
              onClick={imprimirEstadoCuenta}
              disabled={cuotasSeleccionadas.length === 0}
            >
              <FileText className="mr-2 h-4 w-4" />
              Estado de Cuenta
            </Button>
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
