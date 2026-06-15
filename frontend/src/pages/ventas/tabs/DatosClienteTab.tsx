"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Search } from "lucide-react"
import { apiService } from "@/services/api"
import { getApiErrorMessage } from "@/lib/apiError"
import { showNotification } from "@/lib/notification"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"

interface DatosClienteTabProps {
  data: any
  onChange: (data: any) => void
  readOnly?: boolean
  onNotify?: (type: "success" | "error", message: string) => void
}

export function DatosClienteTab({ data, onChange, readOnly = false, onNotify }: DatosClienteTabProps) {
  const [clientes, setClientes] = useState<any[]>([])
  const [paises, setPaises] = useState<any[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [sugerencias, setSugerencias] = useState<any[]>([])
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false)
  const [modalNuevoCliente, setModalNuevoCliente] = useState(false)
  const [guardandoCliente, setGuardandoCliente] = useState(false)
  const [nuevoCliente, setNuevoCliente] = useState<any>({
    nombre: "",
    apellido: "",
    cedula: "",
    ruc: "",
    fecha_nacimiento: "",
    pais: "",
    estado_civil: "",
    sexo: "",
    titulo: "",
    ciudad: "",
    direccion_particular: "",
    telefono_particular: "",
    direccion_laboral: "",
    telefono_laboral: "",
    telefono_movil: "",
    notas: "",
  })

  // Cargar clientes y países
  useEffect(() => {
    const cargarDatos = async () => {
      if (!readOnly) {
        try {
          const [clientesData, paisesData] = await Promise.all([apiService.getClientes(), apiService.getPaises()])
          setClientes(clientesData as any[])
          setPaises(paisesData as any[])
        } catch (error) {
          // Error handling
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
          const rucLc = String(cliente.ruc || "").toLowerCase()
          return nombreCompleto.includes(busquedaLower) || ci.includes(busquedaLower) || rucLc.includes(busquedaLower)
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
      // Error handling
    }
  }

  const buscarCliente = async () => {
    if (!busqueda.trim()) return

    const busquedaLower = busqueda.toLowerCase().trim()
    const clienteEncontrado = clientes.find((cliente: any) => {
      const nombreCompleto = `${cliente.nombre || ""} ${cliente.apellido || ""}`.toLowerCase()
      const ci = (cliente.cedula || "").toLowerCase()
      return nombreCompleto === busquedaLower || ci === busquedaLower
    })

    if (clienteEncontrado) {
      await seleccionarCliente(clienteEncontrado)
    } else {
      // Si no existe, abrir modal para crear nuevo cliente
      setNuevoCliente({
        ...nuevoCliente,
        nombre: busqueda,
        cedula: busqueda,
      })
      setModalNuevoCliente(true)
    }
  }

  const notify = (type: "success" | "error", message: string) => {
    if (onNotify) {
      onNotify(type, message)
      return
    }
    showNotification(type, message)
  }

  const opcionesPaisesModal = useMemo(
    () =>
      (paises || []).map((p: { id?: number; nombre?: string }) => ({
        value: String(p.nombre ?? p.id ?? ""),
        label: String(p.nombre ?? p.id ?? ""),
      })),
    [paises],
  )

  const opcionesEstadoCivilModal = useMemo(
    () => [
      { value: "soltero", label: "Soltero/a" },
      { value: "casado", label: "Casado/a" },
      { value: "divorciado", label: "Divorciado/a" },
      { value: "viudo", label: "Viudo/a" },
    ],
    [],
  )

  const opcionesSexoModal = useMemo(
    () => [
      { value: "masculino", label: "Masculino" },
      { value: "femenino", label: "Femenino" },
    ],
    [],
  )

  const guardarNuevoCliente = async () => {
    try {
      setGuardandoCliente(true)
      const nombreOk = String(nuevoCliente.nombre || "").trim()
      const cedulaOk = String(nuevoCliente.cedula || "").trim()
      if (!nombreOk && !cedulaOk) {
        notify("error", "Indique el nombre y el número de cédula del cliente.")
        return
      }
      if (!nombreOk) {
        notify("error", "Indique el nombre del cliente.")
        return
      }
      if (!cedulaOk) {
        notify("error", "Indique el número de cédula (C.I.) del cliente.")
        return
      }

      const o = (v: unknown) => {
        const t = String(v ?? "").trim()
        return t || null
      }
      const payload = {
        nombre: nombreOk,
        apellido: o(nuevoCliente.apellido),
        cedula: cedulaOk,
        ruc: o(nuevoCliente.ruc),
        fecha_nacimiento: nuevoCliente.fecha_nacimiento || null,
        pais: nuevoCliente.pais || null,
        estado_civil: nuevoCliente.estado_civil || null,
        sexo: nuevoCliente.sexo || null,
        titulo: o(nuevoCliente.titulo),
        ciudad: o(nuevoCliente.ciudad),
        direccion_particular: o(nuevoCliente.direccion_particular),
        telefono_particular: o(nuevoCliente.telefono_particular),
        direccion_laboral: o(nuevoCliente.direccion_laboral),
        telefono_laboral: o(nuevoCliente.telefono_laboral),
        telefono_movil: o(nuevoCliente.telefono_movil),
        notas: o(nuevoCliente.notas),
      }

      const clienteCreado = await apiService.createCliente(payload)

      // Recargar lista de clientes
      const clientesData = await apiService.getClientes()
      setClientes(clientesData as any[])

      // Seleccionar el nuevo cliente
      onChange(clienteCreado)
      setModalNuevoCliente(false)
      setNuevoCliente({
        nombre: "",
        apellido: "",
        cedula: "",
        ruc: "",
        fecha_nacimiento: "",
        pais: "",
        estado_civil: "",
        sexo: "",
        titulo: "",
        ciudad: "",
        direccion_particular: "",
        telefono_particular: "",
        direccion_laboral: "",
        telefono_laboral: "",
        telefono_movil: "",
        notas: "",
      })
      setBusqueda("")
    } catch (error: unknown) {
      const backendMessage = getApiErrorMessage(error, "No se pudo guardar el cliente.")
      notify("error", `No se pudo guardar el cliente: ${backendMessage}`)
    } finally {
      setGuardandoCliente(false)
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
                    placeholder="Buscar por C.I., RUC o nombre..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        buscarCliente()
                      }
                    }}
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
                          <div className="text-sm text-gray-600">
                            CI: {cliente.cedula}
                            {cliente.ruc ? ` · RUC: ${cliente.ruc}` : ""}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <Button variant="outline" size="icon" onClick={buscarCliente}>
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </>
          ) : null}

          {data.id && (
            <div className="p-4 bg-muted rounded-md">
              <div className="font-medium">
                {data.nombre} {data.apellido}
              </div>
              <div className="text-sm text-muted-foreground">
                CI: {data.cedula}
                {data.ruc ? ` · RUC: ${data.ruc}` : ""}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {data.id && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Información Personal</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Código cliente</Label>
                  <Input value={data.codigo || ""} readOnly />
                </div>
                <div className="space-y-2">
                  <Label>C.I. Nº</Label>
                  <Input value={data.cedula || ""} readOnly />
                </div>
                <div className="space-y-2">
                  <Label>R.U.C.</Label>
                  <Input value={data.ruc || ""} readOnly placeholder="—" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nombre <span className="text-red-500">*</span></Label>
                  <Input value={data.nombre || ""} readOnly />
                </div>
                <div className="space-y-2">
                  <Label>Apellido <span className="text-red-500">*</span></Label>
                  <Input value={data.apellido || ""} readOnly />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Fecha de Nacimiento</Label>
                  <Input type="date" value={data.fecha_nacimiento || ""} readOnly />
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

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Sexo</Label>
                  <RadioGroup
                    value={(() => {
                      const s = (data.sexo || "").toLowerCase();
                      if (s === "f" || s === "femenino") return "femenino";
                      return "masculino";
                    })()}
                    disabled
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="masculino" id="masculino" />
                      <Label htmlFor="masculino">Masculino</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="femenino" id="femenino" />
                      <Label htmlFor="femenino">Femenino</Label>
                    </div>
                  </RadioGroup>
                </div>
                <div className="space-y-2">
                  <Label>Ciudad</Label>
                  <Input value={data.ciudad || ""} readOnly />
                </div>
                <div className="space-y-2">
                  <Label>Título</Label>
                  <Input value={data.titulo || ""} placeholder="Ej: Ingeniero, Doctor" readOnly />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Datos de Contacto</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Dirección particular</Label>
                  <Input value={data.direccion_particular || ""} readOnly />
                </div>
                <div className="space-y-2">
                  <Label>Teléfono particular</Label>
                  <Input value={data.telefono_particular || ""} readOnly />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Dirección laboral</Label>
                  <Input value={data.direccion_laboral || ""} readOnly />
                </div>
                <div className="space-y-2">
                  <Label>Teléfono laboral</Label>
                  <Input value={data.telefono_laboral || ""} readOnly />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Teléfono móvil</Label>
                <Input value={data.telefono_movil || ""} readOnly />
              </div>

              <div className="space-y-2">
                <Label>Notas</Label>
                <Textarea value={data.notas || ""} rows={4} readOnly />
              </div>
            </CardContent>
          </Card>
        </>
      )}

      <Dialog open={modalNuevoCliente} onOpenChange={setModalNuevoCliente}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Registrar Nuevo Cliente</DialogTitle>
            <DialogDescription>
              Complete los datos del nuevo cliente. Los campos marcados con * son obligatorios.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            {/* Información Personal */}
            <Card>
              <CardHeader>
                <CardTitle>Información Personal</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <div className="space-y-2">
                    <Label htmlFor="modalNombreCliente">Nombre <span className="text-red-500">*</span></Label>
                    <Input
                      id="modalNombreCliente"
                      placeholder="Juan"
                      value={nuevoCliente.nombre || ""}
                      onChange={(e) => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="modalApellidoCliente">Apellido</Label>
                    <Input
                      id="modalApellidoCliente"
                      placeholder="Pérez"
                      value={nuevoCliente.apellido || ""}
                      onChange={(e) => setNuevoCliente({ ...nuevoCliente, apellido: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="modalCiCliente">C.I. Nº <span className="text-red-500">*</span></Label>
                    <Input
                      id="modalCiCliente"
                      placeholder="1.234.567"
                      value={nuevoCliente.cedula || ""}
                      onChange={(e) => setNuevoCliente({ ...nuevoCliente, cedula: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="modalRucCliente">R.U.C.</Label>
                    <Input
                      id="modalRucCliente"
                      placeholder="Opcional"
                      value={nuevoCliente.ruc || ""}
                      onChange={(e) => setNuevoCliente({ ...nuevoCliente, ruc: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="modalFechaNacimiento">Fecha de Nacimiento</Label>
                    <Input
                      id="modalFechaNacimiento"
                      type="date"
                      value={nuevoCliente.fecha_nacimiento || ""}
                      onChange={(e) => setNuevoCliente({ ...nuevoCliente, fecha_nacimiento: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="modalPaisCliente">País</Label>
                    <SearchableSelect
                      id="modalPaisCliente"
                      value={String(nuevoCliente.pais || "")}
                      onValueChange={(v) => setNuevoCliente({ ...nuevoCliente, pais: v })}
                      options={opcionesPaisesModal}
                      placeholder="Seleccionar"
                      searchPlaceholder="Buscar país…"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="modalEstadoCivil">Estado Civil</Label>
                    <SearchableSelect
                      id="modalEstadoCivil"
                      value={String(nuevoCliente.estado_civil || "")}
                      onValueChange={(v) => setNuevoCliente({ ...nuevoCliente, estado_civil: v })}
                      options={opcionesEstadoCivilModal}
                      placeholder="Seleccionar"
                      searchPlaceholder="Buscar…"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="modalSexoCliente">Sexo</Label>
                    <SearchableSelect
                      id="modalSexoCliente"
                      value={String(nuevoCliente.sexo || "")}
                      onValueChange={(v) => setNuevoCliente({ ...nuevoCliente, sexo: v })}
                      options={opcionesSexoModal}
                      placeholder="Seleccionar"
                      searchPlaceholder="Buscar…"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="modalCiudadCliente">
                      Ciudad <span className="text-muted-foreground font-normal">(opcional)</span>
                    </Label>
                    <Input
                      id="modalCiudadCliente"
                      placeholder="Ciudad o localidad"
                      value={nuevoCliente.ciudad || ""}
                      onChange={(e) => setNuevoCliente({ ...nuevoCliente, ciudad: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="modalTituloCliente">Título</Label>
                    <Input
                      id="modalTituloCliente"
                      placeholder="Ing., Dr., Lic."
                      value={nuevoCliente.titulo || ""}
                      onChange={(e) => setNuevoCliente({ ...nuevoCliente, titulo: e.target.value })}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Datos de Contacto */}
            <Card>
              <CardHeader>
                <CardTitle>Datos de Contacto</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="modalDireccionParticular">
                      Dirección particular <span className="text-muted-foreground font-normal">(opcional)</span>
                    </Label>
                    <Input
                      id="modalDireccionParticular"
                      placeholder="Calle y número"
                      value={nuevoCliente.direccion_particular || ""}
                      onChange={(e) => setNuevoCliente({ ...nuevoCliente, direccion_particular: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="modalTelefonoParticular">
                      Teléfono particular <span className="text-muted-foreground font-normal">(opcional)</span>
                    </Label>
                    <Input
                      id="modalTelefonoParticular"
                      placeholder="(021) 123-456"
                      value={nuevoCliente.telefono_particular || ""}
                      onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono_particular: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="modalDireccionLaboral">
                      Dirección laboral <span className="text-muted-foreground font-normal">(opcional)</span>
                    </Label>
                    <Input
                      id="modalDireccionLaboral"
                      placeholder="Dirección de trabajo"
                      value={nuevoCliente.direccion_laboral || ""}
                      onChange={(e) => setNuevoCliente({ ...nuevoCliente, direccion_laboral: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="modalTelefonoLaboral">
                      Teléfono laboral <span className="text-muted-foreground font-normal">(opcional)</span>
                    </Label>
                    <Input
                      id="modalTelefonoLaboral"
                      placeholder="(021) 654-321"
                      value={nuevoCliente.telefono_laboral || ""}
                      onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono_laboral: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="modalTelefonoMovil">
                    Teléfono móvil <span className="text-muted-foreground font-normal">(opcional)</span>
                  </Label>
                  <Input
                    id="modalTelefonoMovil"
                    placeholder="0981-123456"
                    value={nuevoCliente.telefono_movil || ""}
                    onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono_movil: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="modalNotasCliente">Observaciones</Label>
                  <Textarea
                    id="modalNotasCliente"
                    rows={4}
                    placeholder="Observaciones sobre el cliente..."
                    value={nuevoCliente.notas || ""}
                    onChange={(e) => setNuevoCliente({ ...nuevoCliente, notas: e.target.value })}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalNuevoCliente(false)} disabled={guardandoCliente}>
              Cancelar
            </Button>
            <Button onClick={guardarNuevoCliente} disabled={!nuevoCliente.nombre || !nuevoCliente.cedula || guardandoCliente}>
              {guardandoCliente ? "Guardando..." : "Guardar Cliente"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
