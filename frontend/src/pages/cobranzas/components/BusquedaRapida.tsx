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
}

export function BusquedaRapida({ onBusquedaExitosa }: BusquedaRapidaProps) {
  const [fraccion, setFraccion] = useState("")
  const [manzana, setManzana] = useState("")
  const [lote, setLote] = useState("")
  const [loading, setLoading] = useState(false)

  const [lotesList, setLotesList] = useState<Array<any>>([])
  const [loteFraccionList, setLoteFraccionList] = useState<Array<any>>([])

  useEffect(() => {
    async function obtenerLotes() {
      const lotesTemp = await apiService.getLotes();
      setLotesList(lotesTemp);
    }
    obtenerLotes()
  }, [])
  

  const handleKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>, field: string) => {
    if (e.key === "Enter" && field === "lote" && fraccion && manzana && lote) {
      await buscarCuotas()
    }
  }

  useEffect(()=>{
    if(fraccion){
      const loteFraccionTemp= lotesList.filter(lote => String(lote.fraccion_id) === fraccion);
      setLoteFraccionList(loteFraccionTemp)
    } else {
      setLoteFraccionList([])
      setLote("")
    }
  },[fraccion, lotesList])

  const buscarCuotas = async () => {
    try {
      setLoading(true)
      const fraccionId = Number.parseInt(fraccion)
      const manzanaNum = Number.parseInt(manzana)
      const loteNum = Number.parseInt(lote)

      // Obtener cuotas vencidas para el lote
      const cuotasData = await apiService.getCuotasVencidas(fraccionId, manzanaNum, loteNum)

      if (cuotasData.length === 0) {
        alert("No hay cuotas pendientes para este lote")
        return
      }

      // Obtener datos del lote y venta
      const loteData = await apiService.getLoteByUbicacion(fraccionId, manzanaNum, loteNum)

      // Obtener la venta asociada al primer cuota (todas pertenecen a la misma venta)
      const ventaId = cuotasData[0]?.venta_id
      if (!ventaId) {
        alert("No se pudo determinar la venta asociada")
        return
      }
      const ventaData = await apiService.getVenta(ventaId)

      // Obtener datos del cliente
      const clienteData = ventaData.cliente || (await apiService.getCliente(ventaData.cliente_id))

      onBusquedaExitosa(cuotasData, clienteData, ventaData)
    } catch (error: any) {
      alert(`Error al cargar las cuotas: ${error.message || "Verifique los datos ingresados"}`)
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
        <div className="grid grid-cols-4 gap-2">
          <div className="space-y-2">
            <Label htmlFor="fraccion">Fracción</Label>
            <Select value={fraccion} onValueChange={setFraccion}>
              <SelectTrigger id="fraccion">
                <SelectValue placeholder="Sel." />
              </SelectTrigger>
              <SelectContent>
              {lotesList && (
                lotesList
                  .reduce((acc: any[], lote) => {
                    if (!acc.find((item) => item.id === lote.fraccion_id)) {
                      acc.push({ id: lote.fraccion_id, nombre: lote.fraccion_nombre })
                    }
                    return acc
                  }, [])
                  .map((fr) => (
                    <SelectItem key={fr.id} value={String(fr.id)}>
                      {fr.nombre}
                    </SelectItem>
                  ))
              )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="manzana">Manzana</Label>
            <Input
              id="manzana"
              type="number"
              placeholder="0"
              value={manzana}
              onChange={(e) => setManzana(e.target.value)}
              onKeyDown={(e) => handleKeyDown(e, "manzana")}
              disabled={loading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lote">Lote</Label>
            <Select value={lote} onValueChange={setLote} disabled={loteFraccionList.length<=0}>
              <SelectTrigger id="lote">
                <SelectValue placeholder="Sel." />
              </SelectTrigger>
              <SelectContent>
              {loteFraccionList && (
                loteFraccionList.map(lote => (
                  <SelectItem key={lote.id} value={String(lote.id)}>
                    {lote.lote}
                  </SelectItem>
                ))
              )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 mt-8">
            <Button variant="outline" size="icon" onClick={buscarCuotas}>
                  <Search className="h-4 w-4" />
                </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {loading ? "Buscando..." : "Presione Enter en el campo Lote para cargar los datos"}
        </p>
      </CardContent>
    </Card>
  )
}
