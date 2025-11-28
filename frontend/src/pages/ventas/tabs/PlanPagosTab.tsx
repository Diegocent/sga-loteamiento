"use client"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatCurrency } from "@/lib/utils"

interface PlanPagosTabProps {
  data: any
  onChange: (data: any) => void
  readOnly?: boolean
}

export function PlanPagosTab({ data, onChange, readOnly = false }: PlanPagosTabProps) {
  const cuotas = data.cuotas || []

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
              <Input
                id="cantidadCuotas"
                type="number"
                value={data.cantidad_cuotas || ""}
                onChange={(e) => onChange({ ...data, cantidad_cuotas: Number.parseInt(e.target.value) })}
                readOnly={readOnly}
              />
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
              <Input
                id="diaVencimiento"
                type="number"
                min="1"
                max="31"
                value={data.dia_vencimiento || ""}
                onChange={(e) => onChange({ ...data, dia_vencimiento: Number.parseInt(e.target.value) })}
                readOnly={readOnly}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Calendario de Pagos */}
      {cuotas.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Calendario de Pagos</CardTitle>
            <CardDescription>Plan de cuotas generado</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border overflow-auto">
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
                  {cuotas.map((cuota: any, index: number) => (
                    <tr key={index} className="border-t">
                      <td className="p-2">{cuota.numero_cuota}</td>
                      <td className="p-2">
                        {cuota.fecha_vencimiento ? new Date(cuota.fecha_vencimiento).toLocaleDateString("es-PY") : "-"}
                      </td>
                      <td className="p-2 text-right">{formatCurrency(cuota.capital || 0)}</td>
                      <td className="p-2 text-right">{formatCurrency(cuota.interes || 0)}</td>
                      <td className="p-2 text-right">{formatCurrency(cuota.iva || 0)}</td>
                      <td className="p-2 text-right font-medium">{formatCurrency(cuota.total || 0)}</td>
                      <td className="p-2">{cuota.estado || "Pendiente"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
