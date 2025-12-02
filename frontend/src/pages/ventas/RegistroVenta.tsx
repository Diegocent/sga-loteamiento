"use client"

import { useState } from "react"
import { VentasTable } from "./VentasTable"
import { VentaForm } from "./VentaForm"
import { NotificationBanner } from "@/lib/notification"

export function RegistroVenta() {
  const [showForm, setShowForm] = useState(false)
  const [viewMode, setViewMode] = useState<"create" | "view" | "edit">("create")
  const [selectedVenta, setSelectedVenta] = useState<any>(null)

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
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <NotificationBanner />

      {!showForm ? (
        <VentasTable 
          onNewVenta={() => setShowForm(true)} 
          onViewVenta={handleViewVenta}
          onEditVenta={handleEditVenta}
        />
      ) : (
        <VentaForm mode={viewMode} ventaData={selectedVenta} onClose={handleCloseForm} onSave={handleCloseForm} />
      )}
    </div>
  )
}
