"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { DataGrid, type GridColDef } from "@mui/x-data-grid"
import { esGridLocale } from "@/lib/gridLocale"
import { apiService } from "@/services/api"
import { formatCurrency } from "@/lib/utils"
import { Plus, Eye, Edit } from "lucide-react"
import { usePermisos } from "@/hooks/usePermisos"

interface VentasTableProps {
  onNewVenta: () => void
  onViewVenta: (venta: any) => void
  onEditVenta?: (venta: any) => void
}

const ventasColumns: GridColDef[] = [
  { field: "id", headerName: "ID", width: 80 },
  { field: "numero_venta", headerName: "Número Venta", width: 180, flex: 1 },
  {
    field: "fecha_display",
    headerName: "Fecha",
    width: 120,
    flex: 0.9,
  },
  {
    field: "cliente_nombre",
    headerName: "Cliente",
    width: 200,
    flex: 1.5,
  },
  {
    field: "precio",
    headerName: "Precio",
    width: 140,
    flex: 1,
    renderCell: (params: any) => {
      const precio = params?.row?.precio
      return <div>{precio != null ? formatCurrency(Number(precio)) : ""}</div>
    },
  },
  {
    field: "precio_neto",
    headerName: "Precio Neto",
    width: 140,
    flex: 1,
    renderCell: (params: any) => {
      const precioNeto = params?.row?.precio_neto
      return <div>{precioNeto != null ? formatCurrency(Number(precioNeto)) : ""}</div>
    },
  },
  {
    field: "cantidad_cuotas",
    headerName: "Cuotas",
    width: 100,
    flex: 0.6,
  },
  { field: "forma_pago", headerName: "Forma Pago", width: 120, flex: 0.8 },
  {
    field: "vendedor_nombre",
    headerName: "Vendedor",
    width: 150,
    flex: 1,
  },
  { field: "estado", headerName: "Estado", width: 120, flex: 0.6 },
  {
    field: "actions",
    headerName: "Acciones",
    width: 120,
    renderCell: (params: any) => {
      const puedeVerAccion = params.row.puedeVer !== false
      const puedeEditarAccion = params.row.puedeEditar !== false && params.row.onEdit
      
      if (!puedeVerAccion && !puedeEditarAccion) {
        return null
      }
      
      return (
        <div className="flex gap-2">
          {puedeVerAccion && (
            <Button size="sm" variant="ghost" onClick={() => params.row.onView?.(params.row)} title="Ver detalles">
              <Eye className="h-4 w-4" />
            </Button>
          )}
          {puedeEditarAccion && (
            <Button size="sm" variant="ghost" onClick={() => params.row.onEdit?.(params.row)} title="Editar">
              <Edit className="h-4 w-4" />
            </Button>
          )}
        </div>
      )
    },
  },
]

export function VentasTable({ onNewVenta, onViewVenta, onEditVenta }: VentasTableProps) {
  const { tienePermiso } = usePermisos()
  const [ventas, setVentas] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  // Verificar permisos
  const puedeListar = tienePermiso("ventas", "listar")
  const puedeAgregar = tienePermiso("ventas", "agregar")
  const puedeVer = tienePermiso("ventas", "ver")
  const puedeEditar = tienePermiso("ventas", "editar")

  // Si no tiene permiso para listar, mostrar mensaje
  if (!puedeListar) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Registro de Ventas</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">No tiene permiso para acceder a esta sección</p>
        </CardContent>
      </Card>
    )
  }

  const normalizeVentas = async (ventasRaw: any[]) => {
    const ventasArr = (ventasRaw as any[]) || []

    const clienteIds = Array.from(new Set(ventasArr.map((v: any) => v?.cliente_id).filter((id: any) => id != null)))
    const clientsById: Record<string, any> = {}

    ventasArr.forEach((v: any) => {
      if (v && v.cliente && v.cliente.id != null) {
        clientsById[v.cliente.id] = v.cliente
      }
    })

    const missingClientIds = clienteIds.filter((id: any) => !clientsById[id])
    if (missingClientIds.length > 0) {
      await Promise.all(
        missingClientIds.map(async (id: any) => {
          try {
            const c = await apiService.getCliente(id)
            clientsById[id] = c
          } catch (e) {
            clientsById[id] = null
          }
        }),
      )
    }

    const vendedoresById: Record<string, any> = {}
    ventasArr.forEach((v: any) => {
      if (v && v.vendedor && v.vendedor.id != null) {
        vendedoresById[v.vendedor.id] = v.vendedor
      }
    })

    const needsVendedoresFetch = ventasArr.some((v: any) => !(v && v.vendedor))
    if (needsVendedoresFetch) {
      try {
        const vendedoresList: any[] = await apiService.getVendedores()
        vendedoresList.forEach((vd: any) => {
          if (vd && vd.id != null) vendedoresById[vd.id] = vd
        })
      } catch (e) {
        // Error handling
      }
    }

    return ventasArr.map((venta: any, idx: number) => {
      const clienteObj = venta.cliente || clientsById[venta?.cliente_id] || null
      const vendedorObj = venta.vendedor || vendedoresById[venta?.vendedor_id] || null

      const fechaIso =
        venta && venta.fecha
          ? typeof venta.fecha === "string"
            ? venta.fecha
            : new Date(venta.fecha).toISOString()
          : null

      return {
        id: venta?.id != null ? Number(venta.id) : idx + 1,
        ...venta,
        fecha: fechaIso,
        fecha_display: fechaIso ? new Date(fechaIso).toLocaleDateString("es-PY") : "-",
        cliente: clienteObj,
        cliente_nombre: clienteObj
          ? `${clienteObj.nombre || ""} ${clienteObj.apellido || ""}`.trim()
          : (venta.cliente_nombre ?? `Cliente #${venta?.cliente_id ?? "-"}`),
        vendedor: vendedorObj,
        vendedor_nombre: vendedorObj
          ? `${vendedorObj.nombre || ""}`.trim()
          : (venta.vendedor_nombre ?? `Vendedor #${venta?.vendedor_id ?? "-"}`),
        precio: venta.precio != null ? Number(venta.precio) : 0,
        precio_neto: venta.precio_neto != null ? Number(venta.precio_neto) : 0,
        cantidad_cuotas: venta.cantidad_cuotas || 0,
        onView: puedeVer ? onViewVenta : undefined,
        onEdit: puedeEditar ? onEditVenta : undefined,
        puedeVer,
        puedeEditar,
      }
    })
  }

  useEffect(() => {
    const cargarVentas = async () => {
      try {
        setLoading(true)
        const data = await apiService.getVentas()
        const ventasMapeadas = await normalizeVentas(data)
        // Asegurar que estén ordenadas por ID descendente (por si acaso)
        const ventasOrdenadas = [...ventasMapeadas].sort((a, b) => {
          const idA = Number(a.id) || 0
          const idB = Number(b.id) || 0
          return idB - idA // Descendente (mayor a menor)
        })
        setVentas(ventasOrdenadas)
      } catch (error) {
        // Error handling
      } finally {
        setLoading(false)
      }
    }

    cargarVentas()
  }, [])

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Registro de Ventas</CardTitle>
        {puedeAgregar && (
          <Button onClick={onNewVenta}>
            <Plus className="mr-2 h-4 w-4" />
            Nueva Venta
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <div style={{ height: 600, width: "100%" }}>
          <DataGrid
            rows={ventas}
            columns={ventasColumns}
            loading={loading}
            localeText={esGridLocale}
            initialState={{
              pagination: { paginationModel: { pageSize: 10 } },
              sorting: {
                sortModel: [{ field: 'id', sort: 'desc' }],
              },
            }}
            pageSizeOptions={[10, 25, 50]}
          />
        </div>
      </CardContent>
    </Card>
  )
}
