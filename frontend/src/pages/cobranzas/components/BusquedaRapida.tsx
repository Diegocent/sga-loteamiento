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
        try {
          const lotesData = await apiService.getLotes()
          const lotesFiltrados = (lotesData as any[]).filter(
            (lote: any) => lote.fraccion_id === Number.parseInt(fraccion),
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
    if (!fraccion || !lote) {
      showNotification("error", "Debe seleccionar fracción y lote")
      return
    }

    try {
      setLoading(true)
      const fraccionId = Number.parseInt(fraccion)
      const loteObj = lotes.find((l: any) => l.id.toString() === lote)

      if (!loteObj) {
        showNotification("error", "Lote no encontrado")
        return
      }

      // Manejar manzana que puede tener letras (ej: "1A", "B2", etc.)
      const manzanaStr = String(loteObj.manzana || "0").trim()
      // Intentar parsear como número, si falla usar el string directamente
      let manzanaNum: number | string = Number.parseInt(manzanaStr)
      if (Number.isNaN(manzanaNum)) {
        // Si tiene letras, usar el string completo
        manzanaNum = manzanaStr
      }
      // El backend espera el ID del lote, no el número
      const loteId = loteObj.id

      // Obtener cuotas pendientes y venta activa usando el endpoint único por fracción-manzana-lote
      const respuesta = await apiService.getCuotasVencidas(fraccionId, manzanaNum, loteId)

      // El backend devuelve un objeto con cuotas, venta y cliente
      const cuotasData = respuesta.cuotas || []
      const ventaData = respuesta.venta || null
      const clienteData = respuesta.cliente || null

      // Si no hay venta activa, informar al usuario
      if (!ventaData) {
        showNotification("error", "No hay venta activa para este lote")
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
      showNotification("error", `Error al cargar las cuotas: ${error.message || "Verifique los datos ingresados"}`)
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
        <p className="text-sm text-muted-foreground">
          {loading ? "Buscando..." : "Seleccione fracción y lote para cargar los datos"}
        </p>
      </CardContent>
    </Card>
  )
}
