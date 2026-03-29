"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { VentasTable } from "./VentasTable"
import { VentaForm } from "./VentaForm"
import { NotificationBanner } from "@/lib/notification"
import { usePermisos } from "@/hooks/usePermisos"
import { AccesoDenegado } from "@/components/AccesoDenegado"

export function RegistroVenta() {
  const { tienePermiso, obtenerPermisosPantalla, loading: permisosLoading } = usePermisos()
  const [showForm, setShowForm] = useState(false)
  const [viewMode, setViewMode] = useState<"create" | "view" | "edit">("create")
  const [selectedVenta, setSelectedVenta] = useState<any>(null)
  /** Fuerza remount del formulario para no arrastrar plan de pagos / cuotas_preview entre aperturas */
  const [formMountKey, setFormMountKey] = useState(0)

  // Obtener todos los permisos de ventas
  const permisosVentas = obtenerPermisosPantalla("ventas")

  const handleViewVenta = (venta: any) => {
    setSelectedVenta(venta)
    setViewMode("view")
    setShowForm(true)
  }

  const handleEditVenta = (venta: any) => {
    setSelectedVenta(venta)
    setViewMode("edit")
    setShowForm(true)
  }

  const handleCloseForm = () => {
    setShowForm(false)
    setSelectedVenta(null)
    setViewMode("create")
    setFormMountKey((k) => k + 1)
  }

  // Mostrar loading mientras verificamos permisos
  if (permisosLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Cargando...</p>
        </div>
      </div>
    )
  }

  // Verificar permiso para listar (acceso a la pantalla)
  if (!permisosVentas.listar) {
    return <AccesoDenegado />
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <NotificationBanner />

      {!showForm ? (
        <VentasTable 
          onNewVenta={() => {
            setSelectedVenta(null)
            setViewMode("create")
            setFormMountKey((k) => k + 1)
            setShowForm(true)
          }} 
          onViewVenta={handleViewVenta}
          onEditVenta={handleEditVenta}
          permisos={permisosVentas}
        />
      ) : (
        <VentaForm 
          key={`${formMountKey}-${selectedVenta?.id ?? "nueva"}`}
          mode={viewMode} 
          ventaData={selectedVenta} 
          onClose={handleCloseForm} 
          onSave={handleCloseForm}
          permisos={permisosVentas}
        />
      )}
    </div>
  )
}
