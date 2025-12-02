"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { DataGrid, type GridColDef, type GridRowSelectionModel } from "@mui/x-data-grid"
import { Search } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { esGridLocale } from "@/lib/gridLocale"
import { formatCurrency } from "@/lib/utils"
import { apiService } from "@/services/api"
import type { CuotaSeleccionada } from "@/types/cobranza"

const cuotasColumns: GridColDef[] = [
  {
    field: "numero_cuota",
    headerName: "Cuota",
    width: 80,
    flex: 0.6,
  },
  {
    field: "fecha_vencimiento",
    headerName: "Vencimiento",
    width: 120,
    flex: 1,
    valueFormatter: (params: any) => {
      if (!params.value) return ""
      const date = new Date(params.value)
      return date.toLocaleDateString("es-PY")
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
}

export function DialogCuotas({ ventaData, clienteData, cuotasSeleccionadas, onSeleccionCuotas }: DialogCuotasProps) {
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

  const cargarCuotas = async () => {
    try {
      setLoading(true)
      // Las cuotas ya vienen en ventaData.cuotas si se obtuvieron correctamente
      if (ventaData && ventaData.cuotas && ventaData.cuotas.length > 0) {
        // Mostrar todas las cuotas, no solo las pendientes/vencidas
        setCuotas(ventaData.cuotas)
      } else if (clienteData) {
        // Alternativamente, cargar cuotas por cliente
        const cuotasData = await apiService.getClienteCuotas(clienteData.id)
        setCuotas(cuotasData)
      }
    } catch (error) {
      console.error("Error al cargar cuotas:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleCargarSeleccion = () => {
    const seleccionadas = cuotas.filter((cuota) => selectedIds.includes(cuota.id))
    onSeleccionCuotas(seleccionadas)
    setDialogOpen(false)
  }

  const calcularTotales = () => {
    const cuotasActuales = cuotas.filter((cuota) => selectedIds.includes(cuota.id))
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
        <Button variant="outline">
          <Search className="mr-2 h-4 w-4" />
          Consulta de Vencimientos
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cuotas a Cobrar</DialogTitle>
          <DialogDescription>
            Seleccione las cuotas que desea cobrar. Los totales se calcularán automáticamente.
          </DialogDescription>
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
            <DataGrid
              rows={cuotas}
              columns={cuotasColumns}
              checkboxSelection
              disableRowSelectionOnClick
              pageSizeOptions={[5, 10, 25]}
              onRowSelectionModelChange={(newSelection) => {
                setSelectedIds(newSelection)
              }}
              rowSelectionModel={selectedIds}
              localeText={esGridLocale}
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
