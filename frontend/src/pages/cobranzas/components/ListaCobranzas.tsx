import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { DataGrid, type GridColDef } from "@mui/x-data-grid"
import { Eye } from "lucide-react"
import { esGridLocale } from "@/lib/gridLocale"
import { formatCurrency } from "@/lib/utils"

const cobranzasColumns: GridColDef[] = [
  {
    field: "fecha_cobro",
    headerName: "Fecha",
    width: 120,
    flex: 0.9,
    valueFormatter: (params: any) => {
      if (!params.value) return ""
      const date = new Date(params.value)
      return date.toLocaleDateString("es-PY")
    },
  },
  { field: "cliente_nombre", headerName: "Cliente", width: 200, flex: 2 },
  { 
    field: "ubicacion", 
    headerName: "Ubicación", 
    width: 300, 
    flex: 2,
    valueFormatter: (params: any) => {
      // Si ya viene formateado desde el backend, mostrarlo tal cual
      return params.value || "-"
    }
  },
  { field: "cuota_info", headerName: "Cuota", width: 80, flex: 0.8 },
  {
    field: "total_cobrado",
    headerName: "Monto",
    width: 130,
    flex: 1,
    valueFormatter: (params: any) => formatCurrency(params.value),
  },
  { field: "cobrador_nombre", headerName: "Cobrador", width: 150, flex: 1 },
  {
    field: "actions",
    headerName: "Acciones",
    width: 100,
    flex: 0.6,
    renderCell: () => (
      <Button size="sm" variant="ghost">
        <Eye className="h-4 w-4" />
      </Button>
    ),
  },
]

interface ListaCobranzasProps {
  cobranzas: any[]
  loading: boolean
}

export function ListaCobranzas({ cobranzas, loading }: ListaCobranzasProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Lista de Cobranzas</CardTitle>
      </CardHeader>
      <CardContent>
        <div style={{ height: 500, width: "100%" }}>
          <DataGrid
            rows={cobranzas}
            columns={cobranzasColumns}
            pageSizeOptions={[10, 25, 50]}
            disableRowSelectionOnClick
            localeText={esGridLocale}
            loading={loading}
          />
        </div>
      </CardContent>
    </Card>
  )
}
