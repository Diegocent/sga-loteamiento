"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Search } from "lucide-react"

import { apiService } from "@/services/api"
import { asLotesArrayFromApi, mapLotesFromApi } from "@/pages/catalogos/lotesCatalogMap"
import { lotePermiteBusquedaCobranza } from "@/lib/loteDisponibilidad"

interface BusquedaRapidaProps {
  onBusquedaExitosa: (cuotas: any[], cliente: any, venta: any) => void
  showNotification: (type: "success" | "error", message?: string, title?: string) => void
}

export function BusquedaRapida({ onBusquedaExitosa, showNotification }: BusquedaRapidaProps) {
  const [fraccion, setFraccion] = useState("")
  const [manzana, setManzana] = useState("")
  const [lote, setLote] = useState("")
  const [loading, setLoading] = useState(false)

  const [fracciones, setFracciones] = useState<Array<any>>([])
  const [lotes, setLotes] = useState<Array<any>>([])
  const [loteSeleccionado, setLoteSeleccionado] = useState<any>(null)

  // Cargar fracciones al montar
  useEffect(() => {
    async function obtenerFracciones() {
      try {
        const fraccionesTemp = await apiService.getFracciones()
        setFracciones(fraccionesTemp as any[])
      } catch (error) {
        // Error al cargar fracciones
      }
    }
    obtenerFracciones()
  }, [])
  
  // Cargar lotes cuando se selecciona fracción
  useEffect(() => {
    async function cargarLotes() {
      if (fraccion) {
        setLote("")
        setLoteSeleccionado(null)
        setManzana("")
        try {
          const lotesData = await apiService.getLotes()
          const raw = mapLotesFromApi(asLotesArrayFromApi(lotesData))
          const lotesFiltrados = raw.filter(
            (item: any) =>
              item.fraccion_id === Number.parseInt(fraccion, 10) &&
              lotePermiteBusquedaCobranza(item),
          )
          setLotes(lotesFiltrados)
        } catch (error) {
          // Error al cargar lotes
        }
      } else {
        setLotes([])
        setLote("")
        setManzana("")
        setLoteSeleccionado(null)
      }
    }
    cargarLotes()
  }, [fraccion])

  // Actualizar manzana cuando se selecciona lote
  useEffect(() => {
    if (lote) {
      const loteObj = lotes.find((l: any) => l.id.toString() === lote)
      if (loteObj) {
        setLoteSeleccionado(loteObj)
        setManzana(loteObj.manzana || "")
      }
    } else {
      setLoteSeleccionado(null)
      setManzana("")
    }
  }, [lote, lotes])

  const buscarCuotas = async () => {
    if (!fraccion && !lote) {
      showNotification("error", "Seleccione la fracción y el lote para buscar la venta.")
      return
    }
    if (!fraccion) {
      showNotification("error", "Seleccione la fracción.")
      return
    }
    if (!lote) {
      showNotification("error", "Seleccione el lote.")
      return
    }

    // Declarar manzanaNum fuera del try para que esté disponible en el catch
    let manzanaNum: number | string = ""
    let fraccionId = 0
    let loteId = 0

    try {
      setLoading(true)
      fraccionId = Number.parseInt(fraccion)
      const loteObj = lotes.find((l: any) => l.id.toString() === lote)

      if (!loteObj) {
        showNotification("error", "Lote no encontrado")
        return
      }

      // Obtener manzana del objeto lote o del estado (si está disponible)
      // Priorizar el valor del estado si existe, sino usar el del objeto lote
      const manzanaValue = manzana || loteObj.manzana || ""
      
      // Manejar manzana que puede tener letras (ej: "1A", "B2", "9A", etc.)
      const manzanaStr = String(manzanaValue || "0").trim()
      
      // Verificar si la manzana contiene letras (no solo números)
      // Si contiene letras, usar el string completo; si es solo número, usar el número
      const tieneLetras = /[a-zA-Z]/.test(manzanaStr)
      
      if (tieneLetras) {
        // Si tiene letras, usar el string completo (ej: "9A", "1B", "B2")
        manzanaNum = manzanaStr
      } else {
        // Si es solo número, convertir a número para consistencia
        const parsedManzana = Number.parseInt(manzanaStr)
        manzanaNum = !Number.isNaN(parsedManzana) ? parsedManzana : manzanaStr
      }
      
      // El backend espera el ID del lote, no el número
      loteId = loteObj.id

      // Obtener cuotas pendientes y venta activa usando el endpoint único por fracción-manzana-lote
      const respuesta = await apiService.getCuotasVencidas(fraccionId, manzanaNum, loteId)

      // El backend devuelve un objeto con cuotas, venta y cliente
      const cuotasData = respuesta.cuotas || []
      const ventaData = respuesta.venta || null
      const clienteData = respuesta.cliente || null

      // Si no hay venta activa, informar al usuario
      if (!ventaData) {
        const motivo = (respuesta as any)?.motivo
        showNotification(
          "error",
          motivo === "operacion_saldada"
            ? "Este lote ya tiene la venta totalmente cobrada (finalizada). No hay cuotas pendientes."
            : "No hay venta activa para este lote",
        )
        return
      }

      // Eliminar duplicados de cuotasData por ID
      const cuotasUnicas = cuotasData.reduce((acc: any[], cuota: any) => {
        if (!acc.find((c: any) => c.id === cuota.id)) {
          acc.push(cuota)
        }
        return acc
      }, [])
      
      // Asegurar que ventaData tenga las cuotas para el diálogo
      if (ventaData && !ventaData.cuotas) {
        ventaData.cuotas = cuotasUnicas
      } else if (ventaData && ventaData.cuotas) {
        // Si ya tiene cuotas, eliminar duplicados también
        const ventaCuotasUnicas = ventaData.cuotas.reduce((acc: any[], cuota: any) => {
          if (!acc.find((c: any) => c.id === cuota.id)) {
            acc.push(cuota)
          }
          return acc
        }, [])
        ventaData.cuotas = ventaCuotasUnicas
      }
      
      // Pasar las cuotas únicas y la venta con cuotas incluidas
      onBusquedaExitosa(cuotasUnicas, clienteData, ventaData)
    } catch (error: any) {
      const errorMessage = error?.body?.error || error?.message || "Error desconocido";
      const statusCode = error?.status || error?.body?.status;
      
      if (statusCode === 404) {
        if (errorMessage.includes('Manzana')) {
          showNotification("error", `Manzana "${manzanaNum || manzana || 'desconocida'}" no encontrada en la fracción seleccionada`)
        } else if (errorMessage.includes('Lote')) {
          showNotification("error", `Lote no encontrado en la manzana "${manzanaNum || manzana || 'desconocida'}"`)
        } else {
          showNotification("error", `No se encontraron datos para la ubicación especificada: ${errorMessage}`)
        }
      } else if (statusCode === 400) {
        showNotification("error", `Datos incompletos: ${errorMessage}`)
      } else {
        showNotification("error", `Error al cargar las cuotas: ${errorMessage}`)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Identificación Rápida</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label htmlFor="fraccion">Fracción <span className="text-red-500">*</span></Label>
            <Select value={fraccion} onValueChange={setFraccion} disabled={loading}>
              <SelectTrigger id="fraccion">
                <SelectValue placeholder="Seleccionar" />
              </SelectTrigger>
              <SelectContent>
                {fracciones.map((f: any) => (
                  <SelectItem key={f.id} value={f.id.toString()}>
                    {f.numero} - {f.nombre}
                    </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="manzana">Manzana</Label>
            <Input
              id="manzana"
              type="text"
              placeholder="0"
              value={manzana}
              readOnly
              className="bg-muted"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="lote">Lote <span className="text-red-500">*</span></Label>
            <Select 
              value={lote} 
              onValueChange={setLote} 
              disabled={!fraccion || lotes.length === 0 || loading}
            >
              <SelectTrigger id="lote">
                <SelectValue placeholder="Seleccionar" />
              </SelectTrigger>
              <SelectContent>
                {lotes.map((l: any) => (
                  <SelectItem key={l.id} value={l.id.toString()}>
                    Mz. {l.manzana} - Lote {l.numero}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2 mt-8">
            <Button 
              variant="outline" 
              size="icon" 
              onClick={buscarCuotas}
              disabled={!fraccion || !lote || loading}
            >
                  <Search className="h-4 w-4" />
                </Button>
          </div>
        </div>
        {loading ? <p className="text-sm text-muted-foreground">Buscando…</p> : null}
      </CardContent>
    </Card>
  )
}
