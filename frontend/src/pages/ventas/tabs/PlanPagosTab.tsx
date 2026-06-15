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
import { useAuthStore } from "@/store/authStore"
import { generarCuotasPlan, desgloseIvaMontoLinea } from "./planPagosCuotas"
import { ivaDesdeInteresMoratorio, ivaDesdeMontoLinea70_30 } from "@/lib/ivaCuotas"

/**
 * Cuotas guardadas antes de G/21 (o G/11) conservan IVA antiguo en BD.
 * Reexpresa capital e IVA a partir del subtotal programado (capital + iva) de la fila.
 */
function normalizarCuotaIvaDesdeBackend(cuota: any, pctIva: number) {
  const sub = Math.round((Number(cuota.capital) || 0) + (Number(cuota.iva) || 0))
  if (sub <= 0) return { ...cuota }
  const iva = Math.round(ivaDesdeMontoLinea70_30(sub, pctIva))
  const capital = Math.round(sub - iva)
  return { ...cuota, capital, iva }
}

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

/** `new Date('YYYY-MM-DD')` puede correr un día por UTC; alinea con el calendario del plan. */
function parseVencimientoCuotaLocal(fechaRaw: string | undefined): Date | null {
  if (!fechaRaw) return null
  const s = String(fechaRaw).trim()
  const head = s.slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(head)) {
    return parseFechaLocal(head)
  }
  try {
    const d = new Date(s)
    return Number.isNaN(d.getTime()) ? null : d
  } catch {
    return null
  }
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

/** Orden cronológico: entrega (usa fecha_entrega si existe) → refuerzos y cuotas por fecha */
function ordenarFilasCalendario(
  rows: Array<Record<string, unknown>>,
  fechaEntrega?: string
): Array<Record<string, unknown>> {
  const ts = (row: Record<string, unknown>): number => {
    if (row.id === "entrega") {
      const f = (fechaEntrega as string) || (row.fecha_vencimiento as string)
      if (f) return parseFechaLocal(f).getTime()
      return Number.NEGATIVE_INFINITY
    }
    const fv = row.fecha_vencimiento as string
    if (!fv) return Number.MAX_SAFE_INTEGER
    const t = parseFechaLocal(fv).getTime()
    return Number.isNaN(t) ? Number.MAX_SAFE_INTEGER : t
  }
  const tie = (row: Record<string, unknown>): [number, number] => {
    if (row.id === "entrega") return [0, 0]
    const id = String(row.id ?? "")
    if (id.startsWith("refuerzo-")) {
      const n = parseInt(id.replace("refuerzo-", ""), 10)
      return [1, Number.isNaN(n) ? 0 : n]
    }
    return [2, Number(row.numero_cuota) || 0]
  }
  return [...rows].sort((a, b) => {
    const d = ts(a) - ts(b)
    if (d !== 0) return d
    const [ga, na] = tie(a)
    const [gb, nb] = tie(b)
    if (ga !== gb) return ga - gb
    return na - nb
  })
}

export function PlanPagosTab({ data, onChange, datosFinancieros, readOnly = false }: PlanPagosTabProps) {
  const { user } = useAuthStore()
  const [cuotasGeneradas, setCuotasGeneradas] = useState<CuotaGenerada[]>(() => {
    if (readOnly) return []
    const p = data?.cuotas_preview
    return Array.isArray(p) && p.length > 0 ? (p as CuotaGenerada[]) : []
  })
  const tablaRef = useRef<HTMLDivElement>(null)

  // Si hay cuotas del backend (modo view), usarlas SOLO en modo readOnly
  // En modo crear, siempre usar las cuotas generadas localmente
  const cuotasBackend = readOnly ? (data.cuotas || []) : []

  const pctIvaCuotas =
    Number(datosFinancieros?.ivasCuotas) || Number(data?.iva_porcentaje) || 5

  const planCuotasRegenerado = useMemo(() => {
    if (!readOnly || cuotasBackend.length === 0 || !datosFinancieros) return null
    const cantidadCuotas = data.cantidad_cuotas || cuotasBackend.length
    const fechaInicio = data.fecha_inicio
    if (!fechaInicio || cantidadCuotas < 1) return null
    const diaVencimientoRaw = Number(data.dia_vencimiento)
    const diaVencimiento =
      diaVencimientoRaw >= 1 && diaVencimientoRaw <= 31 ? diaVencimientoRaw : 10

    let precioBase = datosFinancieros.precio || 0
    if (datosFinancieros.aplicarDescuento && datosFinancieros.descuento) {
      precioBase = precioBase - Number(datosFinancieros.descuento)
    }
    const montoEntrega = Number(data.monto_entrega) || 0
    const refuerzoAnual = Number(data.refuerzo) || 0
    const cantidadRefuerzos = Math.max(0, Math.floor(Number(data.cantidad_refuerzos) || 0))
    const totalRefuerzos = refuerzoAnual * cantidadRefuerzos
    const capitalParaCuotas = Math.max(0, precioBase - montoEntrega - totalRefuerzos)

    return generarCuotasPlan({
      cantidadCuotas,
      fechaInicio,
      diaVencimiento,
      capitalParaCuotas,
      ivasCuotasPercent: datosFinancieros.ivasCuotas || 5,
      porcentajeInteresMoratorio: datosFinancieros.porcentajeInteres || 0,
      ivasSobreIntereses: !!datosFinancieros.ivasSobreIntereses,
    })
  }, [
    readOnly,
    cuotasBackend.length,
    data.cantidad_cuotas,
    data.fecha_inicio,
    data.dia_vencimiento,
    data.monto_entrega,
    data.refuerzo,
    data.cantidad_refuerzos,
    datosFinancieros?.precio,
    datosFinancieros?.descuento,
    datosFinancieros?.aplicarDescuento,
    datosFinancieros?.ivasCuotas,
    datosFinancieros?.porcentajeInteres,
    datosFinancieros?.ivasSobreIntereses,
  ])

  const cuotasBackendConInteres = useMemo(() => {
    if (!readOnly) return []
    const plan = planCuotasRegenerado

    return cuotasBackend.map((cuota: any) => {
      const est = String(cuota.estado || "").trim()
      if (est === "Pagada") {
        const cuotaBase = normalizarCuotaIvaDesdeBackend(cuota, pctIvaCuotas)
        const cap = Number(cuotaBase.capital) || 0
        const iv = Number(cuotaBase.iva) || 0
        return {
          ...cuotaBase,
          interes: cuotaBase.interes || 0,
          total: Math.round(cap + iv + (Number(cuotaBase.interes) || 0)),
        }
      }

      const num = Number(cuota.numero_cuota) || 0
      const pr = plan?.find((p) => p.numero_cuota === num)
      if (pr) {
        return {
          ...cuota,
          capital: pr.capital,
          iva: pr.iva,
          interes: pr.interes,
          total: pr.total,
          estado: pr.estado,
        }
      }

      const cuotaBase = normalizarCuotaIvaDesdeBackend(cuota, pctIvaCuotas)
      /** Mora en preview solo si el mes actual es posterior al mes del vencimiento (misma lógica que cobranzas). */
      let estaVencida = false
      let mesesAtraso = 0
      if (cuotaBase.fecha_vencimiento) {
        const fechaVencimiento = parseVencimientoCuotaLocal(String(cuotaBase.fecha_vencimiento))
        if (fechaVencimiento) {
          fechaVencimiento.setHours(0, 0, 0, 0)
          const fechaActual = new Date()
          fechaActual.setHours(0, 0, 0, 0)
          const vy = fechaVencimiento.getFullYear()
          const vm = fechaVencimiento.getMonth()
          const ay = fechaActual.getFullYear()
          const am = fechaActual.getMonth()
          mesesAtraso = (ay - vy) * 12 + (am - vm)
          if (mesesAtraso < 0) mesesAtraso = 0
          estaVencida = mesesAtraso > 0
        }
      }

      if (estaVencida) {
        const porcentajeInteres = datosFinancieros?.porcentajeInteres || data.porcentaje_interes || 0
        if (porcentajeInteres > 0) {
          const capital = Number(cuotaBase.capital) || 0
          const iva = Number(cuotaBase.iva) || 0
          const baseInteres = capital + iva
          // Interés moratorio ACUMULATIVO: interés mensual × meses de atraso.
          const interesMoratorio = baseInteres * (porcentajeInteres / 100) * mesesAtraso
          const ivaInteres =
            datosFinancieros?.ivasSobreIntereses || data.iva_interes
              ? ivaDesdeInteresMoratorio(interesMoratorio)
              : 0
          return {
            ...cuotaBase,
            interes: interesMoratorio,
            iva: iva + ivaInteres,
            total: capital + iva + interesMoratorio + ivaInteres,
            estado: "Vencida",
          }
        }
      }

      const cap = Number(cuotaBase.capital) || 0
      const iv = Number(cuotaBase.iva) || 0
      return {
        ...cuotaBase,
        interes: cuotaBase.interes || 0,
        total: Math.round(cap + iv + (Number(cuotaBase.interes) || 0)),
      }
    })
  }, [
    readOnly,
    cuotasBackend,
    planCuotasRegenerado,
    pctIvaCuotas,
    datosFinancieros?.porcentajeInteres,
    datosFinancieros?.ivasSobreIntereses,
    data.porcentaje_interes,
    data.iva_interes,
  ])

  // Determinar qué cuotas mostrar (sin caché de preview en el padre: solo backend o simulación local)
  const cuotasAMostrar = cuotasBackend.length > 0 ? cuotasBackendConInteres : cuotasGeneradas

  // Filas para el DataGrid (Entrega, Refuerzos y luego cuotas)
  const planPagosRows = useMemo(() => {
    const pctIva = Number(datosFinancieros?.ivasCuotas) || 5
    const montoEntrega = Number(data.monto_entrega) || 0
    const desgloseEntrega = montoEntrega > 0 ? desgloseIvaMontoLinea(montoEntrega, pctIva) : null
    const filaEntrega =
      montoEntrega > 0 && desgloseEntrega
        ? [
            {
              id: "entrega",
              numero_cuota: 0,
              fecha_vencimiento: data.fecha_entrega || "",
              capital: desgloseEntrega.capital,
              interes: 0,
              iva: desgloseEntrega.iva,
              total: desgloseEntrega.total,
              estado: "Pendiente",
            },
          ]
        : []
    const refuerzoAnual = Number(data.refuerzo) || 0
    const cantidadRefuerzos = Math.max(0, Math.floor(Number(data.cantidad_refuerzos) || 0))
    // Misma fecha (día/mes) que Datos generales; cada refuerzo = ese día en años consecutivos
    // (1.º = fecha "primer refuerzo", 2.º = un año después, etc.). Las cuotas mensuales siguen fecha_inicio.
    const fechaBaseRefuerzo = data.fecha_primer_refuerzo || data.fecha_inicio
    const filaRefuerzos = Array.from({ length: cantidadRefuerzos }).map((_, idx) => {
      const n = idx + 1
      let fechaRef = ""
      if (fechaBaseRefuerzo) {
        const fb = parseFechaLocal(fechaBaseRefuerzo)
        const d = new Date(fb.getFullYear() + idx, fb.getMonth(), fb.getDate())
        fechaRef = formatFechaISO(d)
      }
      const desgloseRef = desgloseIvaMontoLinea(refuerzoAnual, pctIva)
      return {
        id: `refuerzo-${n}`,
        numero_cuota: `Refuerzo ${n}`,
        fecha_vencimiento: fechaRef,
        capital: desgloseRef.capital,
        interes: 0,
        iva: desgloseRef.iva,
        total: desgloseRef.total,
        estado: "Pendiente",
      }
    })
    const filasCuotas = cuotasAMostrar.map((cuota: CuotaGenerada, index: number) => ({
      id: cuota.numero_cuota ?? index + 1,
      numero_cuota: cuota.numero_cuota,
      fecha_vencimiento: cuota.fecha_vencimiento,
      capital: cuota.capital,
      interes: cuota.interes,
      iva: cuota.iva,
      total: cuota.total,
      estado: cuota.estado,
    }))
    const combinadas = [...filaEntrega, ...filaRefuerzos, ...filasCuotas] as Array<Record<string, unknown>>
    return ordenarFilasCalendario(combinadas, data.fecha_entrega)
  }, [
    cuotasAMostrar,
    data.monto_entrega,
    data.fecha_entrega,
    data.refuerzo,
    data.cantidad_refuerzos,
    data.fecha_primer_refuerzo,
    data.fecha_inicio,
    datosFinancieros?.ivasCuotas,
  ])

  const planPagosColumns: GridColDef[] = [
    {
      field: "numero_cuota",
      headerName: "Cuota",
      width: 90,
      flex: 0.6,
      valueFormatter: (params) => (params.row?.id === "entrega" ? "Entrega" : params.value),
    },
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
    const diaVencimientoRaw = Number(data.dia_vencimiento)
    const diaVencimiento =
      diaVencimientoRaw >= 1 && diaVencimientoRaw <= 31 ? diaVencimientoRaw : 10

    if (cantidadCuotas && cantidadCuotas > 0 && fechaInicio && datosFinancieros && !readOnly) {
      let precioBase = datosFinancieros.precio || 0
      if (datosFinancieros.aplicarDescuento && datosFinancieros.descuento) {
        precioBase = precioBase - Number(datosFinancieros.descuento)
      }
      const montoEntrega = Number(data.monto_entrega) || 0
      const refuerzoAnual = Number(data.refuerzo) || 0
      const cantidadRefuerzos = Math.max(0, Math.floor(Number(data.cantidad_refuerzos) || 0))
      const totalRefuerzos = refuerzoAnual * cantidadRefuerzos
      const capitalParaCuotas = Math.max(0, precioBase - montoEntrega - totalRefuerzos)

      const cuotas: CuotaGenerada[] = generarCuotasPlan({
        cantidadCuotas,
        fechaInicio,
        diaVencimiento,
        capitalParaCuotas,
        ivasCuotasPercent: datosFinancieros.ivasCuotas || 5,
        porcentajeInteresMoratorio: datosFinancieros.porcentajeInteres || 0,
        ivasSobreIntereses: !!datosFinancieros.ivasSobreIntereses,
      })

      // Siempre sincronizar estado local: al cambiar de tab el componente puede remontarse
      // con cuotasGeneradas = [] mientras data.cuotas_preview sigue igual; si solo comparamos
      // con el padre, no se llamaba setCuotasGeneradas y el calendario no volvía a mostrarse.
      setCuotasGeneradas(cuotas)

      const cuotasActualesStr = JSON.stringify(data.cuotas_preview || [])
      const nuevasCuotasStr = JSON.stringify(cuotas)
      if (cuotasActualesStr !== nuevasCuotasStr) {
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
    data.monto_entrega,
    data.refuerzo,
    data.cantidad_refuerzos,
    datosFinancieros?.precio,
    datosFinancieros?.descuento,
    datosFinancieros?.aplicarDescuento,
    datosFinancieros?.ivasCuotas,
    datosFinancieros?.cobrarInteres,
    datosFinancieros?.porcentajeInteres,
    datosFinancieros?.ivasSobreIntereses,
    readOnly
  ])

  // Calcular totales
  const totales = planPagosRows.reduce(
    (acc: any, cuota: any) => ({
      capital: acc.capital + (cuota.capital || 0),
      interes: acc.interes + (cuota.interes || 0),
      iva: acc.iva + (cuota.iva || 0),
      total: acc.total + (cuota.total || 0),
    }),
    { capital: 0, interes: 0, iva: 0, total: 0 }
  )

  // Función para imprimir la tabla (objetos planos: el DataGrid puede añadir props que rompen jsPDF/autoTable)
  const imprimirTabla = async () => {
    try {
      const filasPdf = planPagosRows.map((r: any) => ({
        numero_cuota: r.numero_cuota ?? "",
        fecha_vencimiento: r.fecha_vencimiento ?? "",
        capital: Number(r.capital) || 0,
        interes: Number(r.interes) || 0,
        iva: Number(r.iva) || 0,
        total: Number(r.total) || 0,
        estado: String(r.estado ?? "Pendiente"),
      }))
      if (filasPdf.length === 0) {
        alert("No hay datos para imprimir. Complete el plan de cuotas y espere a que aparezca el calendario.")
        return
      }

      const usuarioNombre = user?.nombre || user?.usuario || ""
      const datosReporte = {
        cliente: data.cliente ? `${data.cliente.nombre || ""} ${data.cliente.apellido || ""}`.trim() : "",
        cantidadCuotas: data.cantidad_cuotas,
        fechaInicio: data.fecha_inicio ? formatFechaDisplay(data.fecha_inicio) : "",
        cuotas: filasPdf,
        totales,
        usuario: usuarioNombre,
        usuarioGenerador: usuarioNombre,
      }

      const { generarPlanPagosPDF } = await import("@/lib/pdfGenerator")
      await generarPlanPagosPDF(datosReporte)
    } catch (error) {
      console.error("Error al generar PDF:", error)
      alert(
        "No se pudo generar el calendario de pagos para impresión. Verifique los datos del plan e intente nuevamente.",
      )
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
                  onChange={(value) =>
                    onChange({ ...data, cantidad_cuotas: Math.max(1, Math.floor(value)) })
                  }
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
                  onChange={(value) =>
                    onChange({
                      ...data,
                      dia_vencimiento: Math.max(1, Math.min(31, Math.floor(value))),
                    })
                  }
                />
              )}
            </div>
          </div>

          {!readOnly && !datosFinancieros?.precio && (
            <p className="text-sm text-amber-600">Indique el precio en Datos generales.</p>
          )}
          {!readOnly &&
            datosFinancieros?.precio > 0 &&
            cuotasAMostrar.length === 0 &&
            (!data.cantidad_cuotas || !data.fecha_inicio) && (
              <p className="text-sm text-amber-600">Complete cuotas, fecha de inicio y día de vencimiento.</p>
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
