"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { NumberInput } from "@/components/ui/number-input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { formatCurrency, formatNumber } from "@/lib/utils"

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
  const handleDescuentoChange = (field: string, value: number) => {
    onDescuentosChange({ ...descuentos, [field]: value })
  }

  // Calcular saldo total actual sumando los saldos de todas las cuotas pendientes
  // Si una cuota tiene saldo === null, usar el total de esa cuota
  const calcularSaldoTotalActual = () => {
    if (!ventaData?.cuotas || ventaData.cuotas.length === 0) {
      return 0
    }
    return ventaData.cuotas.reduce((suma: number, cuota: any) => {
      // Solo considerar cuotas pendientes o vencidas
      if (cuota.estado !== 'Pendiente' && cuota.estado !== 'Vencida') {
        return suma
      }
      // Si el saldo es null o undefined, usar el total de la cuota
      const saldoCuota = cuota.saldo !== null && cuota.saldo !== undefined 
        ? cuota.saldo 
        : (cuota.total || 0)
      return suma + (saldoCuota || 0)
    }, 0)
  }
  
  const saldoTotalActual = calcularSaldoTotalActual()
  const totalDescuentos = descuentos.descuento_capital + descuentos.descuento_interes
  
  // Nuevo saldo = saldo total actual - totalCobrar (con adelanto incluido) - descuentos (asegurar que no sea negativo)
  const nuevoSaldo = Math.max(0, saldoTotalActual - totales.totalCobrar - totalDescuentos)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Desglose de Importes</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="importeCuota">Importe cuota</Label>
            <Input id="importeCuota" value={formatNumber(totales.capital)} readOnly />
          </div>
          <div className="space-y-2">
            <Label htmlFor="iva">IVA</Label>
            <Input id="iva" value={formatNumber(totales.iva)} readOnly />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="interes">Interés</Label>
            <Input id="interes" value={formatNumber(totales.interes)} readOnly />
          </div>
          <div className="space-y-2">
            <Label htmlFor="otros">Otros</Label>
            <NumberInput
              id="otros"
              placeholder="0"
              value={descuentos.otros_cargos || 0}
              onChange={(value) => handleDescuentoChange("otros_cargos", value)}
            />
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="descuentoCapital">Descuento capital</Label>
            <NumberInput
              id="descuentoCapital"
              placeholder="0"
              value={descuentos.descuento_capital || 0}
              onChange={(value) => handleDescuentoChange("descuento_capital", value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="descuentoIntereses">Descuento intereses</Label>
            <NumberInput
              id="descuentoIntereses"
              placeholder="0"
              value={descuentos.descuento_interes || 0}
              onChange={(value) => handleDescuentoChange("descuento_interes", value)}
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
