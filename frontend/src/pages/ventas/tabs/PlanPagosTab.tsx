"use client"
import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { NumberInput } from "@/components/ui/number-input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Printer } from "lucide-react"
import { formatCurrency, formatNumber } from "@/lib/utils"

interface PlanPagosTabProps {
  data: any
  onChange: (data: any) => void
  datosFinancieros?: {
    precio: number
    descuento: number
    aplicarDescuento: boolean
    ivasCuotas: number
    aplicarIva: boolean
    cobrarInteres: boolean
    porcentajeInteres: number
    ivasSobreIntereses: boolean
  }
  readOnly?: boolean
}

interface CuotaGenerada {
  numero_cuota: number
  fecha_vencimiento: string
  capital: number
  interes: number
  iva: number
  total: number
  estado: string
}

// Helper para parsear fecha ISO sin problemas de timezone
function parseFechaLocal(fechaStr: string): Date {
  if (!fechaStr) return new Date()
  // Si viene en formato YYYY-MM-DD, parseamos manualmente
  const parts = fechaStr.split('-')
  if (parts.length === 3) {
    return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]))
  }
  // Fallback
  return new Date(fechaStr)
}

// Helper para formatear fecha a YYYY-MM-DD
function formatFechaISO(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Helper para formatear fecha a display (DD/MM/YYYY)
function formatFechaDisplay(fechaStr: string): string {
  if (!fechaStr) return '-'
  const date = parseFechaLocal(fechaStr)
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  return `${day}/${month}/${year}`
}

export function PlanPagosTab({ data, onChange, datosFinancieros, readOnly = false }: PlanPagosTabProps) {
  const [cuotasGeneradas, setCuotasGeneradas] = useState<CuotaGenerada[]>([])
  const tablaRef = useRef<HTMLDivElement>(null)

  // Si hay cuotas del backend (modo view), usarlas SOLO en modo readOnly
  // En modo crear, siempre usar las cuotas generadas localmente
  const cuotasBackend = readOnly ? (data.cuotas || []) : []

  // Determinar qué cuotas mostrar
  const cuotasAMostrar = cuotasBackend.length > 0 ? cuotasBackend : cuotasGeneradas

  // Generar cuotas automáticamente cuando se completen los 3 campos
  useEffect(() => {
    const cantidadCuotas = data.cantidad_cuotas
    const fechaInicio = data.fecha_inicio
    const diaVencimiento = data.dia_vencimiento

    // Solo generar si tenemos los 3 campos y datos financieros
    if (cantidadCuotas && cantidadCuotas > 0 && fechaInicio && diaVencimiento && datosFinancieros && !readOnly) {
      // Calcular precio base (con descuento si aplica - ahora es monto directo)
      let precioBase = datosFinancieros.precio || 0
      if (datosFinancieros.aplicarDescuento && datosFinancieros.descuento) {
        precioBase = precioBase - Number(datosFinancieros.descuento)
      }

      // Total Base por cuota (Capital + IVA)
      const totalBasePorCuota = precioBase / cantidadCuotas

      // Cálculo de IVA según regla 70/30
      // El 30% del total es la base gravada, y a eso se le saca el 5% (IVA incluido)
      const baseGravada = totalBasePorCuota * 0.30
      // IVA = BaseGravada - (BaseGravada / 1.05)
      // O lo que es lo mismo: BaseGravada / 21
      let ivaPorCuota = baseGravada / 21

      // Capital es el total menos el IVA calculado
      const capitalPorCuota = totalBasePorCuota - ivaPorCuota

      // Interés por cuota (si aplica)
      let interesPorCuota = 0
      if (datosFinancieros.cobrarInteres && datosFinancieros.porcentajeInteres) {
        interesPorCuota = capitalPorCuota * (datosFinancieros.porcentajeInteres / 100)
      }

      // IVA sobre intereses (si aplica)
      // Asumimos que el IVA sobre intereses sigue la misma lógica o la tasa general
      // Por simplicidad y consistencia con el backend, usaremos 10% si iva_interes es true
      if (datosFinancieros.ivasSobreIntereses && interesPorCuota > 0) {
        // El backend usa 10% fijo para intereses en la línea 343 de ventas.py
        ivaPorCuota += interesPorCuota * 0.10
      }

      // Generar las cuotas
      const cuotas: CuotaGenerada[] = []
      const fechaBase = parseFechaLocal(fechaInicio)

      for (let i = 1; i <= cantidadCuotas; i++) {
        // Calcular fecha de vencimiento
        // La primera cuota vence en el mes siguiente a la fecha de inicio
        let mesObjetivo = fechaBase.getMonth() + i
        let anoObjetivo = fechaBase.getFullYear()

        // Ajustar año si el mes supera 11 (diciembre)
        while (mesObjetivo > 11) {
          mesObjetivo -= 12
          anoObjetivo += 1
        }

        // Obtener el último día del mes objetivo
        const ultimoDiaMes = new Date(anoObjetivo, mesObjetivo + 1, 0).getDate()

        // Usar el día de vencimiento o el último día del mes si es menor
        const diaReal = Math.min(diaVencimiento, ultimoDiaMes)

        const fechaVencimiento = new Date(anoObjetivo, mesObjetivo, diaReal)

        cuotas.push({
          numero_cuota: i,
          fecha_vencimiento: formatFechaISO(fechaVencimiento),
          capital: Math.round(capitalPorCuota),
          interes: Math.round(interesPorCuota),
          iva: Math.round(ivaPorCuota),
          total: Math.round(capitalPorCuota + interesPorCuota + ivaPorCuota),
          estado: "Pendiente"
        })
      }

      // Comparar si las cuotas generadas son diferentes a las actuales para evitar loop infinito
      const cuotasActualesStr = JSON.stringify(data.cuotas_preview || [])
      const nuevasCuotasStr = JSON.stringify(cuotas)

      if (cuotasActualesStr !== nuevasCuotasStr) {
        setCuotasGeneradas(cuotas)
        // Actualizar el data con las cuotas generadas
        onChange({ ...data, cuotas_preview: cuotas })
      }
    } else if (!readOnly) {
      if (cuotasGeneradas.length > 0) {
        setCuotasGeneradas([])
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    data.cantidad_cuotas,
    data.fecha_inicio,
    data.dia_vencimiento,
    datosFinancieros?.precio,
    datosFinancieros?.descuento,
    datosFinancieros?.aplicarDescuento,
    datosFinancieros?.cobrarInteres,
    datosFinancieros?.porcentajeInteres,
    datosFinancieros?.ivasSobreIntereses,
    readOnly
  ])

  // Calcular totales
  const totales = cuotasAMostrar.reduce(
    (acc: any, cuota: any) => ({
      capital: acc.capital + (cuota.capital || 0),
      interes: acc.interes + (cuota.interes || 0),
      iva: acc.iva + (cuota.iva || 0),
      total: acc.total + (cuota.total || 0),
    }),
    { capital: 0, interes: 0, iva: 0, total: 0 }
  )

  // Función para imprimir la tabla
  const imprimirTabla = async () => {
    try {
      // Preparar datos para el reporte PDF
      const datosReporte = {
        cliente: data.cliente ? `${data.cliente.nombre || ''} ${data.cliente.apellido || ''}`.trim() : '',
        cantidadCuotas: data.cantidad_cuotas,
        fechaInicio: data.fecha_inicio ? formatFechaDisplay(data.fecha_inicio) : '',
        cuotas: cuotasAMostrar,
        totales: totales
      }

      const { generarPlanPagosPDF } = await import("@/lib/pdfGenerator")
      await generarPlanPagosPDF(datosReporte)
    } catch (error) {
      console.error("Error al generar PDF:", error)
      alert("Error al generar el documento para impresión")
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Configuración de Cuotas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cantidadCuotas">Cantidad de cuotas <span className="text-red-500">*</span></Label>
              {readOnly ? (
                <Input
                  id="cantidadCuotas"
                  value={formatNumber(data.cantidad_cuotas || 0)}
                  readOnly
                />
              ) : (
                <NumberInput
                  id="cantidadCuotas"
                  value={data.cantidad_cuotas || 0}
                  onChange={(value) => onChange({ ...data, cantidad_cuotas: Math.max(1, Math.floor(value)) })}
                />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="fechaInicio">Fecha inicio <span className="text-red-500">*</span></Label>
              <Input
                id="fechaInicio"
                type="date"
                value={data.fecha_inicio || ""}
                onChange={(e) => onChange({ ...data, fecha_inicio: e.target.value })}
                readOnly={readOnly}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="diaVencimiento">Día de vencimiento <span className="text-red-500">*</span></Label>
              {readOnly ? (
                <Input
                  id="diaVencimiento"
                  value={formatNumber(data.dia_vencimiento || 0)}
                  readOnly
                />
              ) : (
                <NumberInput
                  id="diaVencimiento"
                  value={data.dia_vencimiento || 0}
                  onChange={(value) => onChange({ ...data, dia_vencimiento: Math.max(1, Math.min(31, Math.floor(value))) })}
                />
              )}
            </div>
          </div>

          {!readOnly && !datosFinancieros?.precio && (
            <p className="text-sm text-amber-600">
              ⚠️ Complete primero los datos financieros en la pestaña "Datos Generales" (precio del lote) para ver la simulación de cuotas.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Calendario de Pagos */}
      {cuotasAMostrar.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Calendario de Pagos</CardTitle>
                <CardDescription>
                  {readOnly ? "Plan de cuotas de la venta" : "Simulación del plan de cuotas"}
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={imprimirTabla}>
                <Printer className="mr-2 h-4 w-4" />
                Imprimir
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div ref={tablaRef} className="rounded-md border overflow-auto">
              <table className="w-full">
                <thead className="bg-muted">
                  <tr>
                    <th className="p-2 text-left">Cuota</th>
                    <th className="p-2 text-left">Fecha Venc.</th>
                    <th className="p-2 text-right">Capital</th>
                    <th className="p-2 text-right">Interés</th>
                    <th className="p-2 text-right">IVA</th>
                    <th className="p-2 text-right">Total</th>
                    <th className="p-2 text-left">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {cuotasAMostrar.map((cuota: any, index: number) => (
                    <tr key={index} className="border-t">
                      <td className="p-2">{cuota.numero_cuota}</td>
                      <td className="p-2">
                        {cuota.fecha_vencimiento ? formatFechaDisplay(cuota.fecha_vencimiento) : "-"}
                      </td>
                      <td className="p-2 text-right">{formatCurrency(cuota.capital || 0)}</td>
                      <td className="p-2 text-right">{formatCurrency(cuota.interes || 0)}</td>
                      <td className="p-2 text-right">{formatCurrency(cuota.iva || 0)}</td>
                      <td className="p-2 text-right font-medium">{formatCurrency(cuota.total || 0)}</td>
                      <td className="p-2">{cuota.estado || "Pendiente"}</td>
                    </tr>
                  ))}
                  {/* Fila de totales */}
                  <tr className="border-t bg-muted font-semibold">
                    <td className="p-2" colSpan={2}>TOTALES</td>
                    <td className="p-2 text-right">{formatCurrency(totales.capital)}</td>
                    <td className="p-2 text-right">{formatCurrency(totales.interes)}</td>
                    <td className="p-2 text-right">{formatCurrency(totales.iva)}</td>
                    <td className="p-2 text-right">{formatCurrency(totales.total)}</td>
                    <td className="p-2"></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
