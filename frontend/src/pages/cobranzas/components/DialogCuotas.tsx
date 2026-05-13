"use client"

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { AppDataGrid } from "@/components/AppDataGrid"
import type { GridColDef, GridRowSelectionModel } from "@mui/x-data-grid"
import { Search } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { formatCurrency } from "@/lib/utils"
import { parseLocalDate } from "@/lib/utils"
import type { CuotaSeleccionada } from "@/types/cobranza"
import { format } from "date-fns"
import { desgloseIvaMontoLinea } from "@/pages/ventas/tabs/planPagosCuotas"
import { filasMontosAjustadosSoloSeleccion } from "@/lib/cobranzaFechaPago"

/** Igual que PlanPagosTab: fecha local sin corrimiento UTC */
function parseFechaLocal(fechaStr: string): Date {
  if (!fechaStr) return new Date()
  const s = String(fechaStr).split("T")[0]
  const parts = s.split("-")
  if (parts.length === 3) {
    return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10))
  }
  return new Date(fechaStr)
}

function formatFechaISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

const cuotasColumns: GridColDef[] = [
  {
    field: "numero_cuota",
    headerName: "Cuota",
    width: 80,
    flex: 0.6,
    renderCell: (params: any) => {
      if (params?.row?.id === "entrega" || params?.row?.es_entrega) return <span>Entrega</span>
      if (params?.row?.id === "contado" || params?.row?.es_contado) return <span>Contado</span>
      if (params?.row?.es_refuerzo) return <span>{params.row.numero_cuota ?? "Refuerzo"}</span>
      return <span>{params.value ?? ""}</span>
    },
  },
  {
    field: "fecha_vencimiento",
    headerName: "Vencimiento",
    width: 120,
    flex: 1,
    renderCell: (params: any) => {
      if (!params.value) return <span>-</span>
      try {
        if (typeof params.value === "string" && params.value.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
          return <span>{params.value}</span>
        }
        const date = parseLocalDate(params.value)
        if (!date) return <span>{String(params.value)}</span>
        return <span>{format(date, "dd/MM/yyyy")}</span>
      } catch (error) {
        return <span>{String(params.value)}</span>
      }
    },
  },
  {
    field: "estado",
    headerName: "Estado",
    width: 100,
    flex: 0.8,
    renderCell: (params: any) => {
      const estado = params?.row?.estado || "Pendiente"
      const estadoColors: Record<string, string> = {
        "Pendiente": "text-blue-600",
        "Vencida": "text-red-600",
        "Pagada": "text-green-600",
      }
      return (
        <div className={estadoColors[estado] || ""}>
          {estado}
        </div>
      )
    },
  },
  {
    field: "capital",
    headerName: "Capital",
    width: 130,
    flex: 1,
     renderCell: (params: any) => {
      const capital = params?.row?.capital
      return <div>{capital != null ? formatCurrency(Number(capital)) : ""}</div>
    },
  },
  {
    field: "interes",
    headerName: "Interés",
    width: 120,
    flex: 0.8,
    renderCell: (params: any) => {
      const interes = params?.row?.interes
      return <div>{interes != null ? formatCurrency(Number(interes)) : ""}</div>
    },
  },
  {
    field: "iva",
    headerName: "IVA",
    width: 120,
    flex: 0.8,
    renderCell: (params: any) => {
      const iva = params?.row?.iva
      return <div>{iva != null ? formatCurrency(Number(iva)) : ""}</div>
    },
  },
  {
    field: "total",
    headerName: "Total",
    width: 140,
    flex: 1,
    renderCell: (params: any) => {
      const total = params?.row?.total
      return <div>{total != null ? formatCurrency(Number(total)) : ""}</div>
    },
  },
]

interface DialogCuotasProps {
  ventaData: any
  clienteData: any
  cuotasSeleccionadas: CuotaSeleccionada[]
  onSeleccionCuotas: (cuotas: CuotaSeleccionada[]) => void
  /** YYYY-MM-DD: alinear interés/IVA mostrado con la fecha de pago del formulario. */
  fechaCobroReferencia?: string
  /** Cobro ya registrado: no abrir selección ni modificar líneas desde aquí. */
  soloLectura?: boolean
}

export function DialogCuotas({
  ventaData,
  clienteData,
  cuotasSeleccionadas,
  onSeleccionCuotas,
  fechaCobroReferencia,
  soloLectura = false,
}: DialogCuotasProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [cuotas, setCuotas] = useState<any[]>([])
  const [selectedIds, setSelectedIds] = useState<GridRowSelectionModel>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (dialogOpen && ventaData) {
      cargarCuotas()
    }
  }, [dialogOpen, ventaData])

  useEffect(() => {
    // Sincronizar IDs seleccionados con las cuotas seleccionadas
    setSelectedIds(cuotasSeleccionadas.map((c) => c.id))
  }, [cuotasSeleccionadas])

  const cuotasMostradas = useMemo(
    () =>
      filasMontosAjustadosSoloSeleccion(
        cuotas,
        Array.isArray(selectedIds) ? selectedIds : [],
        fechaCobroReferencia,
        ventaData,
      ),
    [cuotas, selectedIds, fechaCobroReferencia, ventaData],
  )

  const cargarCuotas = async () => {
    try {
      setLoading(true)
      let cuotasFiltradas: any[] = []
      if (ventaData?.cuotas?.length) {
        const cuotasUnicas = ventaData.cuotas.reduce((acc: any[], cuota: any) => {
          if (!acc.find((c: any) => c.id === cuota.id)) {
            acc.push(cuota)
          }
          return acc
        }, [])
        // Keep contado items always; filter regular cuotas by estado
        cuotasFiltradas = cuotasUnicas
          .filter((c: any) => {
            if (c.id === "contado" || c.es_contado) return true  // Always include contado item
            if (c.id === "entrega" || c.es_entrega) return true  // Always include entrega item
            if (c.es_refuerzo) return true  // Always include refuerzo items
            return c.estado === "Pendiente" || c.estado === "Vencida"
          })
          .sort((a: any, b: any) => (a.numero_cuota || 0) - (b.numero_cuota || 0))
      }

      const v = ventaData
      // Alinear con Plan de pagos (ventas): entrega = desglose IVA sobre monto_entrega; fechas desde la venta
      if (v && cuotasFiltradas.length > 0) {
        const montoEntrega = Number(v.monto_entrega) || 0
        const ivaPctVenta = Number(v.iva_porcentaje) || 5
        cuotasFiltradas = cuotasFiltradas.map((c: any) => {
          if (c.id !== "entrega" && !c.es_entrega) return c
          const monto = montoEntrega > 0 ? montoEntrega : Number(c.total) || 0
          const des = desgloseIvaMontoLinea(monto, ivaPctVenta)
          const fec =
            v.fecha_entrega || c.fecha_vencimiento || v.fecha
          return {
            ...c,
            capital: des.capital,
            iva: des.iva,
            total: des.total,
            saldo: des.total,
            fecha_vencimiento: fec ?? c.fecha_vencimiento,
          }
        })
      }

      const filasRefuerzo: any[] = []
      // Only add projected refuerzos for non-contado sales
      const esContado = (v?.forma_pago || '').toLowerCase() === 'contado'
      if (v && !esContado) {
        const ivaPct = Number(v.iva_porcentaje) || 5
        const totalRef = Math.max(0, Math.floor(Number(v.cantidad_refuerzos) || 0))
        const pagados = Number(v.cantidad_refuerzos_pagados) || 0
        const pendientesRef = Math.max(0, totalRef - pagados)
        const montoRef = Number(v.refuerzo) || 0
        const fechaBaseStr =
          v.fecha_primer_refuerzo || v.fecha_inicio || v.fecha || ""
        for (let i = 0; i < pendientesRef; i++) {
          const n = pagados + i + 1
          const d = desgloseIvaMontoLinea(montoRef, ivaPct)
          let fechaRef: string | null = null
          if (fechaBaseStr) {
            const fb = parseFechaLocal(String(fechaBaseStr))
            const fd = new Date(fb.getFullYear() + (n - 1), fb.getMonth(), fb.getDate())
            fechaRef = formatFechaISO(fd)
          }
          filasRefuerzo.push({
            id: `refuerzo-pendiente-${n}`,
            numero_cuota: `Refuerzo ${n}`,
            fecha_vencimiento: fechaRef,
            capital: d.capital,
            interes: 0,
            iva: d.iva,
            total: d.total,
            estado: "Pendiente",
            es_refuerzo: true,
          })
        }
      }

      const filasCombinadas = v ? [...cuotasFiltradas, ...filasRefuerzo] : []
      setCuotas(filasCombinadas)
    } catch (error) {
      setCuotas([])
    } finally {
      setLoading(false)
    }
  }

  const handleCargarSeleccion = () => {
    const seleccionadas = cuotasMostradas.filter((cuota) => selectedIds.includes(cuota.id))
    onSeleccionCuotas(seleccionadas)
    setDialogOpen(false)
  }

  const calcularTotales = () => {
    // Calcular totales basándose en las cuotas seleccionadas actualmente en el diálogo
    // Esto permite que los totales se actualicen en tiempo real cuando se selecciona/deselecciona
    const cuotasActuales = cuotasMostradas.filter((cuota) => selectedIds.includes(cuota.id))
    return cuotasActuales.reduce(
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
  }

  const totales = calcularTotales()
  const clienteNombre = clienteData ? `${clienteData.nombre || ""} ${clienteData.apellido || ""}`.trim() : "N/A"
  const numeroVenta = ventaData?.numero_venta || "N/A"

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={soloLectura}>
          <Search className="mr-2 h-4 w-4" />
          Consulta de Vencimientos
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cuotas a Cobrar</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Cliente</Label>
              <Input disabled value={clienteNombre} />
            </div>
            <div className="space-y-2">
              <Label>Venta N°</Label>
              <Input disabled value={numeroVenta} />
            </div>
          </div>

          <div style={{ height: 400, width: "100%" }}>
            <AppDataGrid
              rows={cuotasMostradas}
              columns={cuotasColumns}
              checkboxSelection
              disableRowSelectionOnClick
              pageSizeOptions={[5, 10, 25, 50, 100]}
              onRowSelectionModelChange={(newSelection) => {
                setSelectedIds(newSelection)
              }}
              rowSelectionModel={selectedIds}
              loading={loading}
              getRowId={(row) => row.id}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Totales</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span>Cuotas seleccionadas:</span>
                <span className="font-bold">{totales.cuotas}</span>
              </div>
              <div className="flex justify-between">
                <span>Capital:</span>
                <span className="font-bold">{formatCurrency(totales.capital)}</span>
              </div>
              <div className="flex justify-between">
                <span>IVA:</span>
                <span className="font-bold">{formatCurrency(totales.iva)}</span>
              </div>
              <div className="flex justify-between">
                <span>Intereses:</span>
                <span className="font-bold">{formatCurrency(totales.interes)}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-lg">
                <span className="font-bold">TOTAL:</span>
                <span className="font-bold text-primary">{formatCurrency(totales.total)}</span>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleCargarSeleccion}>Cargar Selección</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
