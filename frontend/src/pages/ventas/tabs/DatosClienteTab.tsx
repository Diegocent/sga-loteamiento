"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, Plus } from "lucide-react"
import { apiService } from "@/services/api"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"

interface DatosClienteTabProps {
  data: any
  onChange: (data: any) => void
  readOnly?: boolean
}

export function DatosClienteTab({ data, onChange, readOnly = false }: DatosClienteTabProps) {
  const [clientes, setClientes] = useState<any[]>([])
  const [paises, setPaises] = useState<any[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [sugerencias, setSugerencias] = useState<any[]>([])
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false)
  const [modalNuevoCliente, setModalNuevoCliente] = useState(false)
  const [nuevoCliente, setNuevoCliente] = useState<any>({})

  // Cargar clientes y países
  useEffect(() => {
    const cargarDatos = async () => {
      if (!readOnly) {
        try {
          const [clientesData, paisesData] = await Promise.all([apiService.getClientes(), apiService.getPaises()])
          setClientes(clientesData as any[])
          setPaises(paisesData as any[])
        } catch (error) {
          console.error("Error cargando datos:", error)
        }
      }
    }
    cargarDatos()
  }, [readOnly])

  // Filtrar sugerencias mientras se escribe
  useEffect(() => {
    if (busqueda.trim().length > 0 && !readOnly) {
      const busquedaLower = busqueda.toLowerCase().trim()
      const sugerenciasFiltradas = clientes
        .filter((cliente: any) => {
          const nombreCompleto = `${cliente.nombre || ""} ${cliente.apellido || ""}`.toLowerCase()
          const ci = (cliente.cedula || "").toLowerCase()
          return nombreCompleto.includes(busquedaLower) || ci.includes(busquedaLower)
        })
        .slice(0, 5)
      setSugerencias(sugerenciasFiltradas)
      setMostrarSugerencias(sugerenciasFiltradas.length > 0)
    } else {
      setSugerencias([])
      setMostrarSugerencias(false)
    }
  }, [busqueda, clientes, readOnly])

  const seleccionarCliente = async (cliente: any) => {
    try {
      const clienteCompleto = await apiService.getCliente(cliente.id)
      onChange(clienteCompleto)
      setBusqueda("")
      setMostrarSugerencias(false)
    } catch (error) {
      console.error("Error cargando cliente:", error)
    }
  }

  const guardarNuevoCliente = async () => {
    try {
      const clienteCreado = await apiService.createCliente(nuevoCliente)
      setClientes([...clientes, clienteCreado])
      onChange(clienteCreado)
      setModalNuevoCliente(false)
      setNuevoCliente({})
    } catch (error) {
      console.error("Error guardando cliente:", error)
      alert("Error al guardar el cliente")
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Buscar Cliente</CardTitle>
        </CardHeader>
        <CardContent>
          {!readOnly ? (
            <>
              <div className="flex gap-2 mb-4">
                <div className="flex-1 relative">
                  <Input
                    placeholder="Buscar por cédula o nombre..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />
                  {mostrarSugerencias && (
                    <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                      {sugerencias.map((cliente: any) => (
                        <div
                          key={cliente.id}
                          className="p-2 hover:bg-gray-100 cursor-pointer"
                          onClick={() => seleccionarCliente(cliente)}
                        >
                          <div className="font-medium">
                            {cliente.nombre} {cliente.apellido}
                          </div>
                          <div className="text-sm text-gray-600">CI: {cliente.cedula}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <Button variant="outline" size="icon">
                  <Search className="h-4 w-4" />
                </Button>
                <Button onClick={() => setModalNuevoCliente(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Nuevo Cliente
                </Button>
              </div>
            </>
          ) : null}

          {data.id && (
            <div className="p-4 bg-muted rounded-md">
              <div className="font-medium">
                {data.nombre} {data.apellido}
              </div>
              <div className="text-sm text-muted-foreground">CI: {data.cedula}</div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Datos del Cliente */}
      {data.id && (
        <Card>
          <CardHeader>
            <CardTitle>Datos del Cliente</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Código</Label>
                <Input value={data.codigo || ""} readOnly />
              </div>
              <div className="space-y-2">
                <Label>Cédula</Label>
                <Input value={data.cedula || ""} readOnly />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nombre</Label>
                <Input value={data.nombre || ""} readOnly />
              </div>
              <div className="space-y-2">
                <Label>Apellido</Label>
                <Input value={data.apellido || ""} readOnly />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Fecha de Nacimiento</Label>
                <Input value={data.fecha_nacimiento || ""} readOnly />
              </div>
              <div className="space-y-2">
                <Label>País</Label>
                <Input value={data.pais || ""} readOnly />
              </div>
              <div className="space-y-2">
                <Label>Estado Civil</Label>
                <Input value={data.estado_civil || ""} readOnly />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Dirección Particular</Label>
                <Input value={data.direccion_particular || ""} readOnly />
              </div>
              <div className="space-y-2">
                <Label>Teléfono Particular</Label>
                <Input value={data.telefono_particular || ""} readOnly />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Dirección Laboral</Label>
                <Input value={data.direccion_laboral || ""} readOnly />
              </div>
              <div className="space-y-2">
                <Label>Teléfono Laboral</Label>
                <Input value={data.telefono_laboral || ""} readOnly />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Teléfono Móvil</Label>
              <Input value={data.telefono_movil || ""} readOnly />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modal Nuevo Cliente */}
      <Dialog open={modalNuevoCliente} onOpenChange={setModalNuevoCliente}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nuevo Cliente</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nombre *</Label>
                <Input
                  value={nuevoCliente.nombre || ""}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Apellido *</Label>
                <Input
                  value={nuevoCliente.apellido || ""}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, apellido: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Cédula *</Label>
                <Input
                  value={nuevoCliente.cedula || ""}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, cedula: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Teléfono Móvil *</Label>
                <Input
                  value={nuevoCliente.telefono_movil || ""}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono_movil: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>País</Label>
                <Select
                  value={nuevoCliente.pais || ""}
                  onValueChange={(value) => setNuevoCliente({ ...nuevoCliente, pais: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {paises.map((p: any) => (
                      <SelectItem key={p.id} value={p.nombre}>
                        {p.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Fecha de Nacimiento</Label>
                <Input
                  type="date"
                  value={nuevoCliente.fecha_nacimiento || ""}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, fecha_nacimiento: e.target.value })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalNuevoCliente(false)}>
              Cancelar
            </Button>
            <Button onClick={guardarNuevoCliente}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
