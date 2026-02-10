"use client"
import { useState, useEffect, useRef, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { NumberInput } from "@/components/ui/number-input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Printer } from "lucide-react"
import { formatCurrency, formatNumber } from "@/lib/utils"
import { AppDataGrid } from "@/components/AppDataGrid"
import type { GridColDef } from "@mui/x-data-grid"

interface PlanPagosTabProps {
  data: any
  onChange: (data: any) => void
  datosFinancieros?: {
    precio: number
    descuento: number
    aplicarDescuento: boolean
    ivasCuotas: number
    aplicarIva: boolean
    cobrarInteres?: boolean
    porcentajeInteres?: number
    ivasSobreIntereses?: boolean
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

  // Calcular interés moratorio para cuotas vencidas del backend
  const cuotasBackendConInteres = cuotasBackend.map((cuota: any) => {
    // Verificar si la cuota está vencida (por estado o por fecha)
    let estaVencida = false
    
    // Primero verificar por estado
    if (cuota.estado === 'Vencida') {
      estaVencida = true
    } else if (cuota.fecha_vencimiento) {
      // Si no tiene estado Vencida, verificar por fecha
      try {
        const fechaVencimiento = new Date(cuota.fecha_vencimiento)
        if (!isNaN(fechaVencimiento.getTime())) {
          fechaVencimiento.setHours(0, 0, 0, 0)
          const fechaActual = new Date()
          fechaActual.setHours(0, 0, 0, 0)
          estaVencida = fechaVencimiento < fechaActual
        }
      } catch (e) {
        // Si hay error parseando la fecha, no calcular interés
        console.warn('Error parseando fecha de vencimiento:', e)
      }
    }
    
    // Si la cuota está vencida y tenemos datos financieros con interés configurado
    if (estaVencida) {
      // Verificar si hay interés configurado (puede venir de datosFinancieros o de la venta en data)
      const cobrarInteres = datosFinancieros?.cobrarInteres || data.cobrar_interes || false
      const porcentajeInteres = datosFinancieros?.porcentajeInteres || data.porcentaje_interes || 0
      
      if (cobrarInteres && porcentajeInteres > 0) {
        const capital = Number(cuota.capital) || 0
        const iva = Number(cuota.iva) || 0
        const baseInteres = capital + iva  // Calcular sobre capital con IVA
        const interesMoratorio = baseInteres * (porcentajeInteres / 100)
        
        return {
          ...cuota,
          interes: interesMoratorio,
          total: capital + iva + interesMoratorio,
          estado: 'Vencida' // Asegurar que el estado sea Vencida
        }
      }
    }
    
    // Si no está vencida o no hay interés configurado, mantener interés en 0
    return {
      ...cuota,
      interes: cuota.interes || 0
    }
  })

  // Determinar qué cuotas mostrar
  const cuotasAMostrar = cuotasBackend.length > 0 ? cuotasBackendConInteres : cuotasGeneradas

  // Filas para el DataGrid (cada fila con id único)
  const planPagosRows = useMemo(
    () =>
      cuotasAMostrar.map((cuota: CuotaGenerada, index: number) => ({
        id: cuota.numero_cuota ?? index + 1,
        numero_cuota: cuota.numero_cuota,
        fecha_vencimiento: cuota.fecha_vencimiento,
        capital: cuota.capital,
        interes: cuota.interes,
        iva: cuota.iva,
        total: cuota.total,
        estado: cuota.estado,
      })),
    [cuotasAMostrar]
  )

  const planPagosColumns: GridColDef[] = [
    { field: "numero_cuota", headerName: "Cuota", width: 90, flex: 0.6 },
    {
      field: "fecha_vencimiento",
      headerName: "Fecha Venc.",
      width: 120,
      flex: 0.9,
      valueFormatter: (value) => (value ? formatFechaDisplay(value) : "-"),
    },
    {
      field: "capital",
      headerName: "Capital",
      width: 120,
      flex: 0.9,
      type: "number",
      valueFormatter: (value) => formatCurrency(Number(value) || 0),
    },
    {
      field: "interes",
      headerName: "Interés",
      width: 120,
      flex: 0.9,
      type: "number",
      valueFormatter: (value) => formatCurrency(Number(value) || 0),
    },
    {
      field: "iva",
      headerName: "IVA",
      width: 120,
      flex: 0.9,
      type: "number",
      valueFormatter: (value) => formatCurrency(Number(value) || 0),
    },
    {
      field: "total",
      headerName: "Total",
      width: 130,
      flex: 1,
      type: "number",
      valueFormatter: (value) => formatCurrency(Number(value) || 0),
    },
    { field: "estado", headerName: "Estado", width: 110, flex: 0.8 },
  ]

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
      // El 30% del total es la base gravada, y a eso se le aplica el IVA seleccionado (5% o 10%)
      const baseGravada = totalBasePorCuota * 0.30
      // Obtener el porcentaje de IVA seleccionado (por defecto 5%)
      const porcentajeIva = datosFinancieros.ivasCuotas || 5
      // Calcular IVA sobre la base gravada según el porcentaje seleccionado
      // El IVA se calcula directamente sobre la base gravada (no incluido)
      let ivaPorCuota = baseGravada * (porcentajeIva / 100)

      // Capital es el total menos el IVA calculado
      const capitalPorCuota = totalBasePorCuota - ivaPorCuota

      // Obtener datos de interés para calcular moratorio en cuotas vencidas
      const cobrarInteres = datosFinancieros?.cobrarInteres || false
      const porcentajeInteres = datosFinancieros?.porcentajeInteres || 0

      // Generar las cuotas
      const cuotas: CuotaGenerada[] = []
      const fechaBase = parseFechaLocal(fechaInicio)
      const fechaActual = new Date()
      fechaActual.setHours(0, 0, 0, 0) // Normalizar a inicio del día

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
        fechaVencimiento.setHours(0, 0, 0, 0) // Normalizar a inicio del día

        // Determinar estado según fecha de vencimiento
        // Si la fecha de vencimiento es menor a la fecha actual, está vencida
        const estaVencida = fechaVencimiento < fechaActual
        const estado = estaVencida ? "Vencida" : "Pendiente"

        // Calcular interés moratorio solo si la cuota está vencida y hay interés configurado
        let interesPorCuota = 0
        if (estaVencida && cobrarInteres && porcentajeInteres > 0) {
          // Calcular interés moratorio sobre (capital + iva)
          const baseInteres = capitalPorCuota + ivaPorCuota
          interesPorCuota = baseInteres * (porcentajeInteres / 100)
        }

        cuotas.push({
          numero_cuota: i,
          fecha_vencimiento: formatFechaISO(fechaVencimiento),
          capital: Math.round(capitalPorCuota),
          interes: Math.round(interesPorCuota), // Interés moratorio si está vencida
          iva: Math.round(ivaPorCuota),
          total: Math.round(capitalPorCuota + interesPorCuota + ivaPorCuota),
          estado: estado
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
            <div ref={tablaRef} className="space-y-4">
              <div style={{ height: 400, width: "100%" }}>
                <AppDataGrid
                  rows={planPagosRows}
                  columns={planPagosColumns}
                  disableRowSelectionOnClick
                  slots={{ toolbar: null }}
                />
              </div>
              {/* Fila de totales */}
              <div className="rounded-md border bg-muted/50 p-3 grid grid-cols-7 gap-2 text-sm font-semibold">
                <span className="col-span-2">TOTALES</span>
                <span className="text-right">{formatCurrency(totales.capital)}</span>
                <span className="text-right">{formatCurrency(totales.interes)}</span>
                <span className="text-right">{formatCurrency(totales.iva)}</span>
                <span className="text-right">{formatCurrency(totales.total)}</span>
                <span />
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
