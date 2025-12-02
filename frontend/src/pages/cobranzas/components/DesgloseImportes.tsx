"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { formatCurrency } from "@/lib/utils"

interface DesgloseImportesProps {
  totales: any
  descuentos: {
    descuento_capital: number
    descuento_interes: number
    otros_cargos: number
  }
  onDescuentosChange: (descuentos: any) => void
  ventaData: any
  cuotasSeleccionadas?: any[]
  montoAdelantado?: number
}

export function DesgloseImportes({ totales, descuentos, onDescuentosChange, ventaData, cuotasSeleccionadas = [], montoAdelantado = 0 }: DesgloseImportesProps) {
  const handleDescuentoChange = (field: string, value: string) => {
    const numValue = Number.parseFloat(value) || 0
    onDescuentosChange({ ...descuentos, [field]: numValue })
  }

  // Calcular nuevo saldo: precio_neto de la venta - total a cobrar (que incluye adelanto) - descuentos
  // Los descuentos también deben restar al nuevo saldo porque es dinero que no se cobrará después
  const precioNeto = Number(ventaData?.precio_neto) || 0
  const totalDescuentos = descuentos.descuento_capital + descuentos.descuento_interes
  
  // Nuevo saldo = precio_neto - totalCobrar (con adelanto incluido) - descuentos (asegurar que no sea negativo)
  const nuevoSaldo = Math.max(0, precioNeto - totales.totalCobrar - totalDescuentos)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Desglose de Importes</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="importeCuota">Importe cuota</Label>
            <Input id="importeCuota" type="number" value={totales.capital} readOnly />
          </div>
          <div className="space-y-2">
            <Label htmlFor="iva">IVA</Label>
            <Input id="iva" type="number" value={totales.iva} readOnly />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="interes">Interés</Label>
            <Input id="interes" type="number" value={totales.interes} readOnly />
          </div>
          <div className="space-y-2">
            <Label htmlFor="otros">Otros</Label>
            <Input
              id="otros"
              type="number"
              placeholder="0"
              value={descuentos.otros_cargos || ""}
              onChange={(e) => handleDescuentoChange("otros_cargos", e.target.value)}
            />
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="descuentoCapital">Descuento capital</Label>
            <Input
              id="descuentoCapital"
              type="number"
              placeholder="0"
              value={descuentos.descuento_capital || ""}
              onChange={(e) => handleDescuentoChange("descuento_capital", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="descuentoIntereses">Descuento intereses</Label>
            <Input
              id="descuentoIntereses"
              type="number"
              placeholder="0"
              value={descuentos.descuento_interes || ""}
              onChange={(e) => handleDescuentoChange("descuento_interes", e.target.value)}
            />
          </div>
        </div>

        <Separator />

        <div className="space-y-3">
          <div className="flex justify-between">
            <span className="font-medium">Subtotal:</span>
            <span className="font-bold">{formatCurrency(totales.subtotal)}</span>
          </div>
          {montoAdelantado > 0 && (
            <div className="flex justify-between">
              <span className="font-medium">Pago adelantado:</span>
              <span className="font-bold">{formatCurrency(montoAdelantado)}</span>
            </div>
          )}
          <div className="flex justify-between text-lg">
            <span className="font-medium">Total a cobrar:</span>
            <span className="font-bold text-primary">{formatCurrency(totales.totalCobrar)}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-medium">Nuevo saldo:</span>
            <span className="font-bold">{formatCurrency(nuevoSaldo)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
