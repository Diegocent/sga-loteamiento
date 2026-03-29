import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AppDataGrid } from "@/components/AppDataGrid"
import type { GridColDef } from "@mui/x-data-grid"
import { Tooltip } from "@mui/material"
import { Eye, X } from "lucide-react"
import { formatCurrency, parseLocalDate } from "@/lib/utils"
import { format } from "date-fns"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { apiService } from "@/services/api"
import { esEntregaORefuerzoOContado } from "@/lib/cobranzasListaEnriquecida"
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog"

// Función helper para truncar texto y mostrar tooltip
const truncateText = (text: string, maxLength: number = 30): { display: string; full: string } => {
  if (!text) return { display: "-", full: "-" }
  const textStr = String(text)
  if (textStr.length <= maxLength) {
    return { display: textStr, full: textStr }
  }
  return { display: textStr.substring(0, maxLength) + "...", full: textStr }
}

const cobranzasColumns: GridColDef[] = [
  {
    field: "estado_cobranza",
    headerName: "Estado",
    width: 120,
    flex: 0.8,
    renderCell: (params: any) => {
      const estado = params.value || "Finalizada"
      const estadoColors: Record<string, { bg: string; text: string }> = {
        "Finalizada": { bg: "bg-green-100", text: "text-green-700" },
        "Anulada": { bg: "bg-red-100", text: "text-red-700" },
      }
      const colors = estadoColors[estado] || { bg: "bg-gray-100", text: "text-gray-700" }
      return (
        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${colors.bg} ${colors.text}`}>
          {estado}
        </span>
      )
    },
  },
  {
    field: "fecha_cobro",
    headerName: "Fecha",
    width: 120,
    flex: 0.9,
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
    field: "cliente_nombre",
    headerName: "Cliente",
    width: 220,
    minWidth: 180,
    flex: 2,
    renderCell: (params: any) => {
      const raw = params.value
      const text =
        raw == null || String(raw).trim() === "" || raw === "N/A" ? "—" : String(raw).trim()
      if (text === "—") return <span className="text-sm">—</span>
      const { display, full } = truncateText(text, 42)
      if (display === full) return <span className="text-sm">{display}</span>
      return (
        <Tooltip title={full} arrow>
          <span className="text-sm cursor-help">{display}</span>
        </Tooltip>
      )
    },
  },
  { 
    field: "ubicacion", 
    headerName: "Ubicación", 
    width: 320, 
    minWidth: 260,
    flex: 2,
    renderCell: (params: any) => {
      const { display, full } = truncateText(params.value || "-", 48)
      if (display === full) {
        return <span>{display}</span>
      }
      return (
        <Tooltip title={full} arrow>
          <span style={{ cursor: "help" }}>{display}</span>
        </Tooltip>
      )
    }
  },
  { 
    field: "concepto", 
    headerName: "Cuota", 
    width: 200, 
    flex: 1.5,
    renderCell: (params: any) => {
      // Limpiar el concepto: quitar "Pago de cuota/s: " del inicio
      let concepto = params.value || ""
      if (typeof concepto === "string") {
        // Quitar "Pago de cuota/s: " del inicio
        concepto = concepto.replace(/^Pago de cuota\/s:\s*/i, "").trim()
        // También quitar "Cobranza de cuotas" o "Pago de cuota" del inicio por compatibilidad
        concepto = concepto.replace(/^(Cobranza de cuotas|Pago de cuota)\s*[-:]?\s*/i, "").trim()
      }
      
      // Si no hay concepto o quedó vacío, usar el número de cuota
      if (!concepto || concepto === "") {
        concepto = params.row.cuota_numero 
          ? `Cuota ${params.row.cuota_numero}` 
          : (params.row.cuota_id ? `Cuota ${params.row.cuota_id}` : "-")
      }
      
      const { display, full } = truncateText(concepto, 42)
      if (display === full) {
        return <span>{display}</span>
      }
      return (
        <Tooltip title={full} arrow>
          <span style={{ cursor: "help" }}>{display}</span>
        </Tooltip>
      )
    }
  },
  {
    field: "total_cobrado",
    headerName: "Monto",
    width: 130,
    flex: 1,
    renderCell: (params: any) => {
      // Intentar obtener el valor de diferentes formas
      const valor = params.value || params.row?.total_cobrado || 0
      if (valor === null || valor === undefined || valor === "") {
        return <span>-</span>
      }
      const numValor = Number(valor)
      if (isNaN(numValor) || numValor === 0) {
        // Si no hay valor, intentar calcular desde otros campos
        const importe = params.row?.importe_cuota || 0
        const interes = params.row?.interes_cobrado || 0
        const iva = params.row?.iva_cobrado || 0
        const otros = params.row?.otros_cargos || 0
        const descCapital = params.row?.descuento_capital || 0
        const descInteres = params.row?.descuento_interes || 0
        const subtotal = importe + interes + otros - descCapital - descInteres
        const totalCalculado = subtotal + iva
        if (totalCalculado > 0) {
          return <span>{formatCurrency(totalCalculado)}</span>
        }
        return <span>-</span>
      }
      return <span>{formatCurrency(numValor)}</span>
    },
  },
  {
    field: "nuevo_saldo",
    headerName: "Nuevo Saldo",
    width: 130,
    flex: 1,
    renderCell: (params: any) => {
      const valor = params.value
      if (valor === null || valor === undefined || valor === "") {
        return <span>-</span>
      }
      const numValor = Number(valor)
      if (isNaN(numValor)) {
        return <span>-</span>
      }
      return <span>{formatCurrency(numValor)}</span>
    },
  },
  {
    field: "actions",
    headerName: "Acciones",
    width: 150,
    flex: 0.8,
    renderCell: (params: any) => (
      <div className="flex gap-1">
        <Button 
          size="sm" 
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation()
            // El handler se pasa desde el componente padre
            if (params.row.onVerClick) {
              params.row.onVerClick(params.row)
            }
          }}
          title="Ver detalles"
        >
        <Eye className="h-4 w-4" />
      </Button>
        {params.row.estado_cobranza !== 'Anulada' && params.row.puedeAnularCobranza !== false && (
          <Button 
            size="sm" 
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation()
              // El handler se pasa desde el componente padre
              if (params.row.onAnularClick) {
                params.row.onAnularClick(params.row)
              }
            }}
            title="Anular cobro / factura asociada"
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    ),
  },
]

interface PermisosCobranzas {
  listar: boolean
  agregar: boolean
  ver: boolean
  editar: boolean
  eliminar: boolean
}

interface ListaCobranzasProps {
  cobranzas: any[]
  loading: boolean
  onCobranzaAnulada?: () => void
  showNotification: (type: "success" | "error", message?: string, title?: string) => void
  permisos?: PermisosCobranzas
}

export function ListaCobranzas({ cobranzas, loading, onCobranzaAnulada, showNotification, permisos }: ListaCobranzasProps) {
  const [selectedCobranza, setSelectedCobranza] = useState<any | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [anulando, setAnulando] = useState(false)
  const [confirmAnularOpen, setConfirmAnularOpen] = useState(false)
  const [rowParaAnular, setRowParaAnular] = useState<any | null>(null)

  const ejecutarAnulacion = async () => {
    if (!rowParaAnular) return
    try {
      setAnulando(true)
      await apiService.anularCobranza(rowParaAnular.id)
      showNotification("success", "Cobranza anulada exitosamente")
      setConfirmAnularOpen(false)
      setRowParaAnular(null)
      if (onCobranzaAnulada) onCobranzaAnulada()
    } catch (error: any) {
      showNotification("error", `Error al anular la cobranza: ${error.message || "Error desconocido"}`)
    } finally {
      setAnulando(false)
    }
  }

  // Agregar handler a cada fila
  const cobranzasConHandlers = cobranzas.map((cob) => ({
    ...cob,
    puedeAnularCobranza: permisos ? !!permisos.editar : true,
    onVerClick: (row: any) => {
      setSelectedCobranza(row)
      setDialogOpen(true)
    },
    onAnularClick: (row: any) => {
      if (row.estado_cobranza === "Anulada") {
        showNotification("error", "Esta cobranza ya está anulada")
        return
      }
      setRowParaAnular(row)
      setConfirmAnularOpen(true)
    },
  }))

  const handleCloseDialog = () => {
    setDialogOpen(false)
    setSelectedCobranza(null)
  }

  const textoDetalleAnular =
    rowParaAnular &&
    (esEntregaORefuerzoOContado(rowParaAnular)
      ? "Esta acción anulará el cobro; el ítem volverá a figurar como pendiente en el plan (la factura/recibo quedará anulado en el sistema)."
      : "Esta acción restaurará el estado de la cuota a pendiente.")

  return (
    <div className="space-y-4">
      <ConfirmActionDialog
        open={confirmAnularOpen}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmAnularOpen(false)
            setRowParaAnular(null)
          }
        }}
        title="Confirmar anulación de cobranza"
        description={
          rowParaAnular
            ? `¿Está seguro de que desea anular esta cobranza?\n\nFactura: ${rowParaAnular.numero_factura || rowParaAnular.numero_recibo || rowParaAnular.id}\nMonto: ${formatCurrency(rowParaAnular.total_cobrado || 0)}\n\n${textoDetalleAnular || ""}`
            : ""
        }
        confirmLabel="Sí, anular cobranza"
        cancelLabel="Cancelar"
        variant="destructive"
        loading={anulando}
        onConfirm={ejecutarAnulacion}
      />

      <Card>
      <CardHeader>
        <CardTitle>Lista de Cobranzas</CardTitle>
      </CardHeader>
      <CardContent>
        <div style={{ height: 500, width: "100%" }}>
          <AppDataGrid
            rows={cobranzasConHandlers}
            columns={cobranzasColumns}
            disableRowSelectionOnClick
            loading={loading}
          />
        </div>
      </CardContent>
    </Card>

    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalle de Cobranza</DialogTitle>
            <DialogDescription>
              Información completa del registro de cobranza
            </DialogDescription>
          </DialogHeader>
          
          {selectedCobranza && (
            <div className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Número de Factura</label>
                  <p className="text-sm font-semibold">{selectedCobranza.numero_factura || selectedCobranza.numero_recibo || "-"}</p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Estado</label>
                  <p className="text-sm font-semibold">
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                      selectedCobranza.estado_cobranza === 'Anulada' 
                        ? 'bg-red-100 text-red-700' 
                        : 'bg-green-100 text-green-700'
                    }`}>
                      {selectedCobranza.estado_cobranza || 'Finalizada'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Fecha de Cobro</label>
                  <p className="text-sm font-semibold">
                    {selectedCobranza.fecha_cobro 
                      ? (() => {
                          const f = parseLocalDate(selectedCobranza.fecha_cobro)
                          return f ? format(f, "dd/MM/yyyy") : "-"
                        })()
                      : "-"}
                  </p>
                </div>
                {selectedCobranza.fecha_anulacion && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">Fecha de Anulación</label>
                    <p className="text-sm font-semibold">
                      {format(new Date(selectedCobranza.fecha_anulacion), "dd/MM/yyyy HH:mm")}
                    </p>
                  </div>
                )}
              </div>

              <Separator />

              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Cliente</label>
                <p className="text-sm font-semibold">{selectedCobranza.cliente_nombre || "-"}</p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Ubicación</label>
                <p className="text-sm font-semibold">{selectedCobranza.ubicacion || "-"}</p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Concepto</label>
                <p className="text-sm font-semibold">
                  {(() => {
                    let concepto = selectedCobranza.concepto || "-"
                    if (typeof concepto === "string" && concepto !== "-") {
                      // Quitar "Pago de cuota/s: " del inicio para mostrar en el popup
                      concepto = concepto.replace(/^Pago de cuota\/s:\s*/i, "").trim()
                    }
                    return concepto
                  })()}
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Cobrador</label>
                <p className="text-sm font-semibold">{selectedCobranza.cobrador_nombre || "Sistema"}</p>
              </div>

              <Separator />

              <div className="space-y-3">
                <h3 className="text-sm font-semibold">Desglose de Importes</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">Capital</label>
                    <p className="text-sm font-semibold">
                      {formatCurrency(selectedCobranza.importe_cuota || 0)}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">Interés</label>
                    <p className="text-sm font-semibold">
                      {formatCurrency(selectedCobranza.interes_cobrado || 0)}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">IVA</label>
                    <p className="text-sm font-semibold">
                      {formatCurrency(selectedCobranza.iva_cobrado || 0)}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">Otros Cargos</label>
                    <p className="text-sm font-semibold">
                      {formatCurrency(selectedCobranza.otros_cargos || 0)}
                    </p>
                  </div>
                </div>

                {(selectedCobranza.descuento_capital > 0 || selectedCobranza.descuento_interes > 0) && (
                  <>
                    <Separator />
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-muted-foreground">Descuento Capital</label>
                        <p className="text-sm font-semibold text-red-600">
                          -{formatCurrency(selectedCobranza.descuento_capital || 0)}
                        </p>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-muted-foreground">Descuento Interés</label>
                        <p className="text-sm font-semibold text-red-600">
                          -{formatCurrency(selectedCobranza.descuento_interes || 0)}
                        </p>
                      </div>
                    </div>
                  </>
                )}

                <Separator />

                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Subtotal</label>
                  <p className="text-sm font-semibold">
                    {formatCurrency(selectedCobranza.subtotal || 0)}
                  </p>
                </div>

                {selectedCobranza.monto_adelantado > 0 && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">Pago Adelantado</label>
                    <p className="text-sm font-semibold text-blue-600">
                      {formatCurrency(selectedCobranza.monto_adelantado || 0)}
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Total Cobrado</label>
                  <p className="text-lg font-bold text-primary">
                    {formatCurrency(selectedCobranza.total_cobrado || 0)}
                  </p>
                </div>

                {selectedCobranza.nuevo_saldo !== undefined && selectedCobranza.nuevo_saldo !== null && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">Nuevo Saldo</label>
                    <p className="text-sm font-semibold">
                      {formatCurrency(selectedCobranza.nuevo_saldo || 0)}
                    </p>
                  </div>
                )}
              </div>

              {selectedCobranza.fecha_creacion && (
                <>
                  <Separator />
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">Fecha de Creación</label>
                    <p className="text-sm font-semibold">
                      {format(new Date(selectedCobranza.fecha_creacion), "dd/MM/yyyy HH:mm")}
                    </p>
                  </div>
                </>
              )}

              <div className="flex justify-end pt-4">
                <Button variant="outline" onClick={handleCloseDialog}>
                  Cerrar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
