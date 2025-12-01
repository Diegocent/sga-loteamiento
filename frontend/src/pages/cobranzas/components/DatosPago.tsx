"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DialogCuotas } from "./DialogCuotas"
import type { CuotaSeleccionada, DatosPagoForm } from "@/types/cobranza"

interface DatosPagoProps {
  clienteData: any
  ventaData: any
  cuotasSeleccionadas: CuotaSeleccionada[]
  datosPago: DatosPagoForm
  onDatosPagoChange: (datos: DatosPagoForm) => void
  onSeleccionCuotas: (cuotas: CuotaSeleccionada[]) => void
  totales: any
}

export function DatosPago({
  clienteData,
  ventaData,
  cuotasSeleccionadas,
  datosPago,
  onDatosPagoChange,
  onSeleccionCuotas,
  totales,
}: DatosPagoProps) {
  const handleChange = (field: keyof DatosPagoForm, value: any) => {
    onDatosPagoChange({ ...datosPago, [field]: value })
  }

  const clienteNombre = clienteData ? `${clienteData.nombre || ""} ${clienteData.apellido || ""}`.trim() : "N/A"

  const precioPorCuota = totales.cuotas > 0 ? totales.totalCobrar / totales.cuotas : 0

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Datos del Pago</CardTitle>
        <DialogCuotas
          ventaData={ventaData}
          clienteData={clienteData}
          cuotasSeleccionadas={cuotasSeleccionadas}
          onSeleccionCuotas={onSeleccionCuotas}
        />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="cliente">Cliente</Label>
          <Input id="cliente" disabled value={clienteNombre} />
        </div>

        <div className="space-y-3">
          <Label>Tipo de Pago</Label>
          <RadioGroup value={datosPago.tipo_pago} onValueChange={(value) => handleChange("tipo_pago", value)}>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="normal" id="tipo-normal" />
              <Label htmlFor="tipo-normal" className="font-normal cursor-pointer">
                Pago de cuotas seleccionadas
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="adelantado" id="tipo-adelantado" />
              <Label htmlFor="tipo-adelantado" className="font-normal cursor-pointer">
                Pago adelantado
              </Label>
            </div>
          </RadioGroup>
        </div>

        {datosPago.tipo_pago === "adelantado" && (
          <div className="space-y-2 p-4 border rounded-lg bg-muted/50">
            <Label htmlFor="montoAdelantado">Monto Adelantado (₲)</Label>
            <Input
              id="montoAdelantado"
              type="number"
              placeholder="Ingrese el monto adelantado"
              value={datosPago.monto_adelantado || ""}
              onChange={(e) => handleChange("monto_adelantado", Number.parseFloat(e.target.value) || 0)}
            />
            <p className="text-sm text-muted-foreground">
              Este monto se descontará de las siguientes cuotas disponibles
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="fechaPago">Fecha de pago</Label>
            <Input
              id="fechaPago"
              type="date"
              value={datosPago.fecha_cobro}
              onChange={(e) => handleChange("fecha_cobro", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cobrador">Cobrador</Label>
            <Select value={datosPago.cobrador_id} onValueChange={(value) => handleChange("cobrador_id", value)}>
              <SelectTrigger id="cobrador">
                <SelectValue placeholder="Seleccionar" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Cobrador 1</SelectItem>
                <SelectItem value="2">Cobrador 2</SelectItem>
                <SelectItem value="3">Oficina</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="concepto">Concepto</Label>
          <Input
            id="concepto"
            value={datosPago.concepto}
            onChange={(e) => handleChange("concepto", e.target.value)}
            placeholder="Pago de cuota"
          />
        </div>

        {datosPago.tipo_pago === "normal" && (
          <div className="grid grid-cols-2 gap-4 mt-2">
            <div className="space-y-2">
              <Label htmlFor="cantidadCuotas">Cantidad de cuotas a pagar</Label>
              <Input id="cantidadCuotas" value={totales.cuotas} readOnly />
            </div>
            <div className="space-y-2">
              <Label htmlFor="precioPorCuota">Precio por cuota (promedio)</Label>
              <Input id="precioPorCuota" value={precioPorCuota.toFixed(2)} readOnly />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
