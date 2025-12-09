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

      // Capital por cuota
      const capitalPorCuota = precioBase / cantidadCuotas

      // Interés por cuota (si aplica)
      let interesPorCuota = 0
      if (datosFinancieros.cobrarInteres && datosFinancieros.porcentajeInteres) {
        interesPorCuota = capitalPorCuota * (datosFinancieros.porcentajeInteres / 100)
      }

      // IVA por cuota
      let ivaPorCuota = 0
      if (datosFinancieros.aplicarIva && datosFinancieros.ivasCuotas) {
        // IVA sobre el capital
        ivaPorCuota = capitalPorCuota * (datosFinancieros.ivasCuotas / 100)
        
        // IVA sobre intereses (si aplica)
        if (datosFinancieros.ivasSobreIntereses && interesPorCuota > 0) {
          ivaPorCuota += interesPorCuota * (datosFinancieros.ivasCuotas / 100)
        }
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

      setCuotasGeneradas(cuotas)
      
      // Actualizar el data con las cuotas generadas
      onChange({ ...data, cuotas_preview: cuotas })
    } else if (!readOnly) {
      setCuotasGeneradas([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.cantidad_cuotas, data.fecha_inicio, data.dia_vencimiento, datosFinancieros, readOnly])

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
  const imprimirTabla = () => {
    const contenido = tablaRef.current
    if (!contenido) return

    const ventanaImpresion = window.open("", "_blank")
    if (!ventanaImpresion) {
      alert("Por favor, permita las ventanas emergentes para imprimir")
      return
    }

    const estilos = `
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h1 { text-align: center; margin-bottom: 20px; font-size: 18px; }
        h2 { margin-bottom: 10px; font-size: 14px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        th, td { border: 1px solid #333; padding: 8px; text-align: left; font-size: 12px; }
        th { background-color: #f0f0f0; font-weight: bold; }
        .text-right { text-align: right; }
        .font-bold { font-weight: bold; }
        .totales { background-color: #e8e8e8; }
        .fecha { text-align: right; margin-bottom: 20px; font-size: 12px; }
        @media print {
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      </style>
    `

    ventanaImpresion.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Plan de Pagos</title>
          ${estilos}
        </head>
        <body>
          <h1>PLAN DE PAGOS</h1>
          <p class="fecha">Fecha: ${new Date().toLocaleDateString("es-PY")}</p>
          
          <h2>Configuración</h2>
          <p>Cantidad de cuotas: ${data.cantidad_cuotas || 0}</p>
          <p>Fecha de inicio: ${data.fecha_inicio ? formatFechaDisplay(data.fecha_inicio) : "-"}</p>
          <p>Día de vencimiento: ${data.dia_vencimiento || "-"}</p>
          
          <h2>Detalle de Cuotas</h2>
          <table>
            <thead>
              <tr>
                <th>Cuota</th>
                <th>Fecha Venc.</th>
                <th class="text-right">Capital</th>
                <th class="text-right">Interés</th>
                <th class="text-right">IVA</th>
                <th class="text-right">Total</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              ${cuotasAMostrar.map((cuota: any) => {
                // Formatear fecha manualmente para evitar problemas de timezone
                let fechaDisplay = '-'
                if (cuota.fecha_vencimiento) {
                  const parts = cuota.fecha_vencimiento.split('-')
                  if (parts.length === 3) {
                    fechaDisplay = parts[2] + '/' + parts[1] + '/' + parts[0]
                  }
                }
                return `
                <tr>
                  <td>${cuota.numero_cuota}</td>
                  <td>${fechaDisplay}</td>
                  <td class="text-right">${formatCurrency(cuota.capital || 0)}</td>
                  <td class="text-right">${formatCurrency(cuota.interes || 0)}</td>
                  <td class="text-right">${formatCurrency(cuota.iva || 0)}</td>
                  <td class="text-right font-bold">${formatCurrency(cuota.total || 0)}</td>
                  <td>${cuota.estado || "Pendiente"}</td>
                </tr>
              `}).join("")}
              <tr class="totales">
                <td colspan="2" class="font-bold">TOTALES</td>
                <td class="text-right font-bold">${formatCurrency(totales.capital)}</td>
                <td class="text-right font-bold">${formatCurrency(totales.interes)}</td>
                <td class="text-right font-bold">${formatCurrency(totales.iva)}</td>
                <td class="text-right font-bold">${formatCurrency(totales.total)}</td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </body>
      </html>
    `)

    ventanaImpresion.document.close()
    ventanaImpresion.focus()
    setTimeout(() => {
      ventanaImpresion.print()
    }, 250)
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
              <Label htmlFor="cantidadCuotas">Cantidad de cuotas *</Label>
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
              <Label htmlFor="fechaInicio">Fecha inicio *</Label>
              <Input
                id="fechaInicio"
                type="date"
                value={data.fecha_inicio || ""}
                onChange={(e) => onChange({ ...data, fecha_inicio: e.target.value })}
                readOnly={readOnly}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="diaVencimiento">Día de vencimiento *</Label>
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
