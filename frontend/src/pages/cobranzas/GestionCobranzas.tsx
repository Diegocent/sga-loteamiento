"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import { apiService } from "@/services/api"
import { ListaCobranzas } from "./components/ListaCobranzas"
import { FormularioCobranza } from "./components/FormularioCobranza"

export function GestionCobranzas() {
  const [showForm, setShowForm] = useState(false)
  const [cobranzas, setCobranzas] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  // Cargar cobranzas al montar el componente
  useEffect(() => {
    if (!showForm) {
      cargarCobranzas()
    }
  }, [showForm])

  const cargarCobranzas = async () => {
    try {
      setLoading(true)
      const data = await apiService.getCobranzas()

      // Mapear datos para la tabla con información completa
      const cobranzasMapeadas = data.map((cob: any) => {
        // Extraer datos de la cuota y venta si están disponibles
        return {
          id: cob.id,
          fecha_cobro: cob.fecha_cobro,
          cliente_nombre: cob.cliente_nombre || "N/A",
          ubicacion: cob.ubicacion || "-",
          concepto: cob.concepto || `Cuota ${cob.cuota_id}`,
          total_cobrado: cob.total_cobrado,
          cobrador_nombre: cob.cobrador_nombre || "Sistema",
          ...cob,
        }
      })

      setCobranzas(cobranzasMapeadas)
    } catch (error) {
      // Error handling
    } finally {
      setLoading(false)
    }
  }

  const handleCobranzaGuardada = () => {
    setShowForm(false)
    cargarCobranzas()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gestión de Cobranzas</h1>
          <p className="text-muted-foreground">Registro y consulta de pagos de cuotas</p>
        </div>
        {!showForm && (
          <Button onClick={() => setShowForm(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Generar Nuevo Cobro
          </Button>
        )}
      </div>

      {!showForm ? (
        <ListaCobranzas 
          cobranzas={cobranzas} 
          loading={loading} 
          onCobranzaAnulada={handleCobranzaGuardada}
        />
      ) : (
        <FormularioCobranza onCancel={() => setShowForm(false)} onSuccess={handleCobranzaGuardada} />
      )}
    </div>
  )
}
