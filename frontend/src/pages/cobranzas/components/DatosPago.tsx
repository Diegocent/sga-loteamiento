"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { NumberInput } from "@/components/ui/number-input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { DialogCuotas } from "./DialogCuotas"
import { formatCurrency, formatNumber } from "@/lib/utils"
import type { CuotaSeleccionada, DatosPagoForm } from "@/types/cobranza"
import { apiService } from "@/services/api"
import { SearchableSelect, type SearchableSelectOption } from "@/components/ui/searchable-select"

interface DatosPagoProps {
  clienteData: any
  ventaData: any
  cuotasSeleccionadas: CuotaSeleccionada[]
  datosPago: DatosPagoForm
  onDatosPagoChange: (datos: DatosPagoForm) => void
  onSeleccionCuotas: (cuotas: CuotaSeleccionada[]) => void
  totales: any
  nuevoSaldo?: number
  /** Cuota objetivo del adelanto (misma lógica que el servidor). */
  adelantoCuotaDestino?: number | null
  /** Tope del monto adelantado (saldo de esa cuota y saldo de la operación). */
  adelantoMontoMaximo?: number
  fechaCobroReferencia?: string
  soloLectura?: boolean
  /** Tras guardar cobranza: permite corregir solo el N° de factura (p. ej. atasco de impresora). */
  mantenerEditableNumeroFactura?: boolean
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
  adelantoCuotaDestino = null,
  adelantoMontoMaximo = 0,
  fechaCobroReferencia,
  soloLectura = false,
  mantenerEditableNumeroFactura = false,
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
  const esVentaContado = (ventaData?.forma_pago || "").toLowerCase() === "contado"

  const opcionesCobradores: SearchableSelectOption[] = cobradores.map((c) => ({
    value: String(c.id),
    label: c.nombre,
  }))
  // Esto asegura consistencia entre pago normal y adelantado
  const cantidadCuotas = totales.cuotas
  const precioPorCuota = totales.cuotas > 0 ? totales.totalCobrar / totales.cuotas : 0

  return (
    <Card className={soloLectura ? "opacity-[0.88]" : undefined}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>Datos del Pago</CardTitle>
        {!esVentaContado && (
          <DialogCuotas
            ventaData={ventaData}
            clienteData={clienteData}
            cuotasSeleccionadas={cuotasSeleccionadas}
            onSeleccionCuotas={onSeleccionCuotas}
            fechaCobroReferencia={fechaCobroReferencia}
            soloLectura={soloLectura}
          />
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="cliente">Cliente</Label>
          <Input id="cliente" disabled value={clienteNombre} />
        </div>

        {!esVentaContado && (
          <div className="flex items-start space-x-3 rounded-lg border p-3">
            <Checkbox
              id="chk-adelanto"
              checked={datosPago.tipo_pago === "adelantado"}
              disabled={soloLectura}
              onCheckedChange={(checked) => {
                const activo = checked === true
                onDatosPagoChange({
                  ...datosPago,
                  tipo_pago: activo ? "adelantado" : "normal",
                  monto_adelantado: activo ? datosPago.monto_adelantado : 0,
                })
              }}
            />
            <div className="space-y-1 leading-none">
              <Label htmlFor="chk-adelanto" className="cursor-pointer font-medium">
                Pago adelantado
              </Label>
            </div>
          </div>
        )}

        {!esVentaContado && datosPago.tipo_pago === "adelantado" && (
          <div className="space-y-2 p-4 border rounded-lg bg-muted/50">
            <Label htmlFor="montoAdelantado">Monto Adelantado (₲)</Label>
            <NumberInput
              id="montoAdelantado"
              placeholder="Ingrese el monto adelantado"
              value={datosPago.monto_adelantado || 0}
              disabled={soloLectura}
              onChange={(value) => handleChange("monto_adelantado", value)}
            />
            {(() => {
              const esCuotaMensual = (c: any) =>
                c &&
                c.id !== "entrega" &&
                !c.es_entrega &&
                !c.es_refuerzo &&
                !(typeof c.id === "string" && String(c.id).startsWith("refuerzo-pendiente-"))
              const cuotasMensualesSeleccionadas = cuotasSeleccionadas
                .filter(esCuotaMensual)
                .sort((a: any, b: any) => (Number(a?.numero_cuota) || 0) - (Number(b?.numero_cuota) || 0))
              const proximaCuota = cuotasMensualesSeleccionadas[0]

              if (!proximaCuota) {
                return (
                  <p className="text-sm text-amber-600 font-medium">
                    Para usar adelanto, primero seleccione al menos una cuota mensual en "Consulta de Vencimientos".
                  </p>
                )
              }

              const montoAdelantado = Number(datosPago.monto_adelantado) || 0

              const montoMaximo =
                adelantoMontoMaximo > 0 ? adelantoMontoMaximo : Math.min(nuevoSaldo, Number(proximaCuota.total) || 0)
              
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
                  {!errorMonto && (
                    <p className="text-sm text-muted-foreground">Máximo: {formatCurrency(montoMaximo)}</p>
                  )}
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
              disabled={soloLectura}
              onChange={(e) => handleChange("fecha_cobro", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cobrador">Cobrador</Label>
            <SearchableSelect
              id="cobrador"
              value={String(datosPago.cobrador_id || "")}
              onValueChange={(value) => handleChange("cobrador_id", value)}
              options={opcionesCobradores}
              placeholder="Seleccionar cobrador"
              searchPlaceholder="Buscar cobrador…"
              disabled={soloLectura || loadingCobradores}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="concepto">Concepto</Label>
          <Input
            id="concepto"
            value={datosPago.concepto}
            disabled={soloLectura}
            onChange={(e) => handleChange("concepto", e.target.value)}
            placeholder="Pago Cuota N° 1/120 Lote ... Manzana ... Fracción ... mes 11/2025"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="numeroFactura">Número de factura</Label>
          <Input
            id="numeroFactura"
            value={datosPago.numero_factura || ""}
            disabled={soloLectura && !mantenerEditableNumeroFactura}
            onChange={(e) => handleChange("numero_factura", e.target.value)}
            placeholder="001-001-0000001"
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
