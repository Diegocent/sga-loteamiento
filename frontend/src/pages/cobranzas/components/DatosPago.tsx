"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { NumberInput } from "@/components/ui/number-input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DialogCuotas } from "./DialogCuotas"
import { formatCurrency, formatNumber } from "@/lib/utils"
import type { CuotaSeleccionada, DatosPagoForm } from "@/types/cobranza"
import { apiService } from "@/services/api"

interface DatosPagoProps {
  clienteData: any
  ventaData: any
  cuotasSeleccionadas: CuotaSeleccionada[]
  datosPago: DatosPagoForm
  onDatosPagoChange: (datos: DatosPagoForm) => void
  onSeleccionCuotas: (cuotas: CuotaSeleccionada[]) => void
  totales: any
  nuevoSaldo?: number
}

export function DatosPago({
  clienteData,
  ventaData,
  cuotasSeleccionadas,
  datosPago,
  onDatosPagoChange,
  onSeleccionCuotas,
  totales,
  nuevoSaldo = 0,
}: DatosPagoProps) {
  const [cobradores, setCobradores] = useState<any[]>([])
  const [loadingCobradores, setLoadingCobradores] = useState(false)

  // Cargar cobradores al montar el componente
  useEffect(() => {
    const cargarCobradores = async () => {
      try {
        setLoadingCobradores(true)
        const data = await apiService.getCobradores()
        const normalize = (r: any) => (r && r.data ? r.data : r || [])
        const raw = normalize(data) || []
        // Filtrar solo los activos (excluir "Oficina" de la BD si existe)
        const otros = raw.filter((c: any) => c.activo !== false && c.nombre !== "Oficina" && c.codigo !== "0")
        
        // "Oficina" es una opción hardcodeada, no viene de la BD
        const oficinaOption = { id: "oficina", nombre: "Oficina", codigo: "0" }
        const ordenados = [oficinaOption, ...otros]
        setCobradores(ordenados)
        
        // Si no hay cobrador seleccionado, seleccionar "Oficina" por defecto
        if (!datosPago.cobrador_id) {
          onDatosPagoChange({ ...datosPago, cobrador_id: "oficina" })
        }
      } catch (error) {
        console.error("Error al cargar cobradores:", error)
        // Si hay error, al menos mostrar "Oficina"
        const oficinaOption = { id: "oficina", nombre: "Oficina", codigo: "0" }
        setCobradores([oficinaOption])
        if (!datosPago.cobrador_id) {
          onDatosPagoChange({ ...datosPago, cobrador_id: "oficina" })
        }
      } finally {
        setLoadingCobradores(false)
      }
    }
    cargarCobradores()
  }, [])

  const handleChange = (field: keyof DatosPagoForm, value: any) => {
    onDatosPagoChange({ ...datosPago, [field]: value })
  }

  const clienteNombre = clienteData ? `${clienteData.nombre || ""} ${clienteData.apellido || ""}`.trim() : "N/A"

  // Siempre usar las cuotas seleccionadas para cantidad y promedio
  // Esto asegura consistencia entre pago normal y adelantado
  const cantidadCuotas = totales.cuotas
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
            <NumberInput
              id="montoAdelantado"
              placeholder="Ingrese el monto adelantado"
              value={datosPago.monto_adelantado || 0}
              onChange={(value) => handleChange("monto_adelantado", value)}
            />
            {(() => {
              // Obtener la próxima cuota pendiente para validaciones
              const proximaCuota = ventaData?.cuotas?.find((c: any) => 
                c.estado === 'Pendiente' || c.estado === 'Vencida'
              ) || cuotasSeleccionadas[0]
              
              if (!proximaCuota) {
                return (
                  <p className="text-sm text-amber-600">
                    No hay cuotas pendientes disponibles
                  </p>
                )
              }
              
              const saldoCuota = proximaCuota.saldo !== null && proximaCuota.saldo !== undefined 
                ? proximaCuota.saldo 
                : proximaCuota.total
              const montoAdelantado = Number(datosPago.monto_adelantado) || 0
              
              // El monto máximo es el menor entre: saldo de la cuota, total de la cuota, y el nuevo saldo base
              // nuevoSaldo aquí es el nuevo saldo base (sin incluir adelanto) que viene de FormularioCobranza
              const montoMaximoCuota = Math.min(saldoCuota || 0, proximaCuota.total || 0)
              const montoMaximo = Math.min(montoMaximoCuota, nuevoSaldo)
              
              // El nuevo saldo después del adelanto es: nuevo saldo base - monto adelantado
              const nuevoSaldoAdelantado = Math.max(0, nuevoSaldo - montoAdelantado)
              
              const errorMonto = montoAdelantado > montoMaximo
              
              return (
                <>
                  {errorMonto && (
                    <p className="text-sm text-red-600 font-medium">
                      El monto no puede ser mayor a {formatCurrency(montoMaximo)} (nuevo saldo disponible)
                    </p>
                  )}
            <p className="text-sm text-muted-foreground">
                    Máximo permitido: {formatCurrency(montoMaximo)} (no puede exceder el nuevo saldo)
                  </p>
                  {montoAdelantado > 0 && (
                    <div className="mt-2 p-2 bg-background border rounded">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">Nuevo saldo después del adelanto:</span>
                        <span className="font-bold">{formatCurrency(nuevoSaldoAdelantado)}</span>
                      </div>
                    </div>
                  )}
                </>
              )
            })()}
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
            <Select 
              value={datosPago.cobrador_id} 
              onValueChange={(value) => handleChange("cobrador_id", value)}
              disabled={loadingCobradores}
            >
              <SelectTrigger id="cobrador">
                <SelectValue placeholder={loadingCobradores ? "Cargando..." : "Seleccionar"} />
              </SelectTrigger>
              <SelectContent>
                {cobradores.map((cobrador) => (
                  <SelectItem key={cobrador.id} value={String(cobrador.id)}>
                    {cobrador.nombre}
                  </SelectItem>
                ))}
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

          <div className="grid grid-cols-2 gap-4 mt-2">
            <div className="space-y-2">
              <Label htmlFor="cantidadCuotas">Cantidad de cuotas a pagar</Label>
            <Input id="cantidadCuotas" value={formatNumber(cantidadCuotas)} readOnly />
            </div>
            <div className="space-y-2">
              <Label htmlFor="precioPorCuota">Precio por cuota (promedio)</Label>
            <Input id="precioPorCuota" value={formatNumber(precioPorCuota)} readOnly />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
