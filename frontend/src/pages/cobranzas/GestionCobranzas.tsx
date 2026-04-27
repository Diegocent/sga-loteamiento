"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Plus, Check, X, Loader2 } from "lucide-react"
import { apiService } from "@/services/api"
import { ListaCobranzas } from "./components/ListaCobranzas"
import { FormularioCobranza } from "./components/FormularioCobranza"
import { usePermisos } from "@/hooks/usePermisos"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
import { AccesoDenegado } from "@/components/AccesoDenegado"
import { getApiErrorMessage } from "@/lib/apiError"
import { enriquecerCobranzasDesdeVentas } from "@/lib/cobranzasListaEnriquecida"

export function GestionCobranzas() {
  const { obtenerPermisosPantalla, loading: permisosLoading } = usePermisos()
  const [showForm, setShowForm] = useState(false)
  const [cobranzas, setCobranzas] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  
  // Notification state
  const [notification, setNotification] = useState<{
    type: "success" | "error" | null;
    title?: string;
    message: string;
  }>({ type: null, message: "" });

  const showNotification = (
    type: "success" | "error",
    message?: string,
    title?: string
  ) => {
    if (type === "success") {
      setNotification({
        type,
        title: title ?? "Proceso Completado",
        message: message ?? "",
      });
    } else {
      setNotification({
        type,
        title: title ?? "Error",
        message: message ?? "",
      });
    }
    // Auto-hide after 5 seconds
    setTimeout(() => {
      setNotification({ type: null, message: "" });
    }, 5000);
  };

  // Obtener permisos de cobranzas
  const permisosCobranzas = obtenerPermisosPantalla("cobranzas")

  // Cargar cobranzas al montar el componente
  useEffect(() => {
    if (!showForm && !permisosLoading && permisosCobranzas.listar) {
      cargarCobranzas()
    }
  }, [showForm, permisosLoading, permisosCobranzas.listar])

  const cargarCobranzas = async () => {
    try {
      setLoading(true)
      const raw = await apiService.getCobranzas()
      const data = await enriquecerCobranzasDesdeVentas(raw)

      // Mapear datos para la tabla con información completa
      const cobranzasMapeadas = data.map((cob: any) => ({
        ...cob,
        cliente_nombre: (cob.cliente_nombre && String(cob.cliente_nombre).trim()) || "—",
        ubicacion: cob.ubicacion?.trim?.() || cob.ubicacion || "—",
        concepto: cob.concepto || (cob.cuota_id != null ? `Cuota ${cob.cuota_id}` : "—"),
        cobrador_nombre: cob.cobrador_nombre || "Sistema",
      }))

      setCobranzas(cobranzasMapeadas)
    } catch (error: unknown) {
      const backendMessage = getApiErrorMessage(error, "No se pudieron cargar las cobranzas.")
      showNotification("error", `Error al cargar cobranzas: ${backendMessage}`)
    } finally {
      setLoading(false)
    }
  }

  const handleCobranzaGuardada = () => {
    setShowForm(false)
    cargarCobranzas()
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

  // Si no tiene permiso para listar, mostrar mensaje
  if (!permisosCobranzas.listar) {
    return <AccesoDenegado />
  }

  return (
    <div className="space-y-6">
      {notification.type && (
        <div className="fixed top-4 right-4 z-[200] w-full max-w-sm px-4 pointer-events-none">
          <Alert
            className={
              notification.type === "success"
                ? "pointer-events-auto border border-green-600 bg-green-50"
                : "pointer-events-auto border border-red-600 bg-red-50"
            }
            variant="default"
          >
            {notification.type === "success" ? (
              <Check className="size-4 text-green-700" />
            ) : (
              <X className="size-4 text-red-700" />
            )}
            <AlertTitle
              className={
                notification.type === "success" ? "text-green-700" : "text-red-700"
              }
            >
              {notification.title ??
                (notification.type === "success" ? "Proceso Completado" : "Error")}
            </AlertTitle>
            <AlertDescription
              className={
                notification.type === "success" ? "text-green-700" : "text-red-700"
              }
            >
              {notification.message}
            </AlertDescription>
          </Alert>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gestión de Cobranzas</h1>
          <p className="text-muted-foreground">Registro y consulta de pagos de cuotas</p>
        </div>
        {!showForm && permisosCobranzas.agregar && (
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
          showNotification={showNotification}
          permisos={permisosCobranzas}
        />
      ) : (
        <FormularioCobranza 
          onCancel={() => setShowForm(false)} 
          onSuccess={handleCobranzaGuardada}
          showNotification={showNotification}
        />
      )}
    </div>
  )
}
