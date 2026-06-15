"use client";

import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppDataGrid } from "@/components/AppDataGrid";
import { Save, Plus } from "lucide-react";
import { apiService } from "@/services/api";
import { clientesColumns } from "../columns";
import type { CatalogosContextValue } from "../types";
import { isUserCancelledAction } from "@/lib/userCancelled";
import { SearchableSelect } from "@/components/ui/searchable-select";

interface ClientesTabProps {
  catalogos: CatalogosContextValue;
  permisos?: {
    listar: boolean;
    agregar: boolean;
    ver: boolean;
    editar: boolean;
    eliminar: boolean;
  };
}

export function ClientesTab({ catalogos, permisos }: ClientesTabProps) {
  const {
    showForm,
    clientes,
    paises,
    formMode,
    clientePais,
    setClientePais,
    clienteEstadoCivil,
    setClienteEstadoCivil,
    clienteSexo,
    setClienteSexo,
    clienteCodigo,
    currentRecord,
    setShowForm,
    setFormMode,
    setClientes,
    setUpdateTarget,
    setUpdateConfirmOpen,
    handleAgregar,
    handleCancelar,
    handleCreate,
    getValue,
    getColumnsFor,
    showNotification,
  } = catalogos;

  // Estado local para los campos del formulario (evita pérdida de datos en re-renders)
  const [formFields, setFormFields] = useState({
    nombre: "",
    apellido: "",
    cedula: "",
    ruc: "",
    fechaNacimiento: "",
    ciudad: "",
    direccionParticular: "",
    telefonoParticular: "",
    direccionLaboral: "",
    telefonoLaboral: "",
    telefonoMovil: "",
    titulo: "",
    notas: "",
  });

  const updateFormField = (field: string, value: string) => {
    setFormFields(prev => ({ ...prev, [field]: value }));
  };

  /** Normaliza el sexo guardado (acepta valores legacy M/F y masculino/femenino). */
  const normalizarSexoCliente = (raw: unknown): string => {
    const s = String(raw ?? "").trim().toLowerCase();
    if (s === "m" || s === "masculino") return "masculino";
    if (s === "f" || s === "femenino") return "femenino";
    return "";
  };

  const opcionesPaisesCliente = useMemo(
    () =>
      (paises || []).map((p: { id?: number; nombre?: string }) => ({
        value: String(p.nombre ?? p.id ?? ""),
        label: String(p.nombre ?? p.id ?? ""),
      })),
    [paises],
  );
  const opcionesEstadoCivilCliente = useMemo(
    () => [
      { value: "soltero", label: "Soltero" },
      { value: "casado", label: "Casado" },
      { value: "divorciado", label: "Divorciado" },
      { value: "viudo", label: "Viudo" },
    ],
    [],
  );
  const opcionesSexoCliente = useMemo(
    () => [
      { value: "masculino", label: "Masculino" },
      { value: "femenino", label: "Femenino" },
    ],
    [],
  );

  // Estado para campos con errores de validación
  const [fieldErrors, setFieldErrors] = useState<Set<string>>(new Set());

  // Tab activo del formulario
  const [activeFormTab, setActiveFormTab] = useState<string>("general");

  // Función para limpiar error de un campo específico
  const clearFieldError = (fieldId: string) => {
    setFieldErrors(prev => {
      const newSet = new Set(prev);
      newSet.delete(fieldId);
      return newSet;
    });
  };

  // Resetear o cargar formulario cuando se abre
  // Resetear o cargar formulario cuando se abre
  useEffect(() => {
    if (showForm.clientes) {
      if (formMode === "create") {
        setFormFields({
          nombre: "",
          apellido: "",
          cedula: "",
          ruc: "",
          fechaNacimiento: "",
          ciudad: "",
          direccionParticular: "",
          telefonoParticular: "",
          direccionLaboral: "",
          telefonoLaboral: "",
          telefonoMovil: "",
          titulo: "",
          notas: "",
        });
        setClientePais("");
        setClienteEstadoCivil("");
        setClienteSexo("");
        setActiveFormTab("general");
      } else if ((formMode === "edit" || formMode === "view") && currentRecord) {
        setFormFields({
          nombre: currentRecord.nombre ?? "",
          apellido: currentRecord.apellido ?? "",
          cedula: currentRecord.cedula ?? currentRecord.ci ?? "",
          ruc: currentRecord.ruc ?? "",
          fechaNacimiento: currentRecord.fecha_nacimiento ?? "",
          ciudad: currentRecord.ciudad ?? "",
          direccionParticular: currentRecord.direccion_particular ?? "",
          telefonoParticular: currentRecord.telefono_particular ?? "",
          direccionLaboral: currentRecord.direccion_laboral ?? "",
          telefonoLaboral: currentRecord.telefono_laboral ?? "",
          telefonoMovil: currentRecord.telefono_movil ?? "",
          titulo: currentRecord.titulo ?? "",
          notas: currentRecord.notas ?? "",
        });
        setClientePais(currentRecord.pais ?? "");
        setClienteEstadoCivil(currentRecord.estado_civil ?? "");
        setClienteSexo(normalizarSexoCliente(currentRecord.sexo));
        setActiveFormTab("general");
      }
    }
  }, [showForm.clientes, formMode, currentRecord, setClientePais, setClienteEstadoCivil, setClienteSexo]);

  const handleSave = async () => {
    // Obligatorios: solo Nombre y C.I. (mismo criterio que la pantalla de venta).
    // El resto (apellido, país, estado civil, sexo, etc.) es opcional.
    const camposObligatorios = [
      { campo: "Nombre", valor: formFields.nombre, id: "nombreCliente", tab: "general" },
      { campo: "C.I.", valor: formFields.cedula, id: "ciCliente", tab: "general" },
    ];

    const errores = camposObligatorios.filter(c => !c.valor || c.valor.toString().trim() === "");

    if (errores.length > 0) {
      setFieldErrors(new Set(errores.map(e => e.id)));

      // Cambiar a la pestaña del primer error
      const primerError = errores[0];
      if (primerError) {
        setActiveFormTab(primerError.tab);
      }

      showNotification("error", `Falta completar: ${errores.map((e) => e.campo).join(", ")}.`);
      return;
    }
    setFieldErrors(new Set());

    const optStr = (s: string) => {
      const t = (s || "").trim();
      return t === "" ? null : t;
    };
    const payload = {
      nombre: formFields.nombre.trim(),
      apellido: optStr(formFields.apellido),
      cedula: formFields.cedula.trim(),
      ruc: optStr(formFields.ruc),
      fecha_nacimiento: formFields.fechaNacimiento || null,
      pais: optStr(clientePais),
      estado_civil: optStr(clienteEstadoCivil),
      sexo: optStr(clienteSexo),
      ciudad: optStr(formFields.ciudad),
      direccion_particular: optStr(formFields.direccionParticular),
      telefono_particular: optStr(formFields.telefonoParticular),
      direccion_laboral: optStr(formFields.direccionLaboral),
      telefono_laboral: optStr(formFields.telefonoLaboral),
      telefono_movil: optStr(formFields.telefonoMovil),
      titulo: optStr(formFields.titulo),
      notas: optStr(formFields.notas),
    };

    const updateClienteFn = async () => {
      await apiService.updateCliente(currentRecord.id, payload);
      try {
        const resp = await apiService.getClientes();
        const normalize = (r: any) => (r && r.data ? r.data : r || []);
        const raw = normalize(resp) || [];
        const mapped = (raw || []).map((c: any) => ({
          ...c,
          ci: c.cedula ?? c.ci ?? "",
          telefono:
            c.telefono_movil ??
            c.telefono_particular ??
            c.telefono_laboral ??
            c.telefono ??
            "",
        }));
        setClientes(mapped);
      } catch (refreshErr) {
        // ignore refresh err
      }
      setShowForm((s) => ({ ...s, clientes: false }));
      setFormMode("create");
      showNotification("success", "Cliente actualizado correctamente", "Proceso Completado");
    };

    const createClienteFn = async () => {
      await handleCreate("clientes", payload);
    };

    try {
      if (formMode === "edit" && currentRecord && currentRecord.id) {
        setUpdateTarget({ tab: "clientes", payload, recordId: currentRecord.id });
        setUpdateConfirmOpen(true);
        (window as any).__pendingUpdateFn = updateClienteFn;
        (window as any).__pendingCreateFn = createClienteFn;
      } else {
        await createClienteFn();
      }
    } catch (err) {
      if (isUserCancelledAction(err)) return;
      showNotification("error", "Error al guardar el cliente");
    }
  };

  return (
    <div className="space-y-6">
      {!showForm.clientes ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Lista de Clientes</CardTitle>
            <div>
              <Button onClick={() => handleAgregar("clientes")}>
                <Plus className="mr-2 h-4 w-4" />
                Agregar Cliente
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div style={{ height: 500, width: "100%" }}>
              <AppDataGrid
                rows={clientes}
                columns={getColumnsFor("clientes", clientesColumns)}
                disableRowSelectionOnClick
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <Tabs value={activeFormTab} onValueChange={setActiveFormTab}>
            <TabsList>
              <TabsTrigger value="general">General</TabsTrigger>
              <TabsTrigger value="contacto">Contacto</TabsTrigger>
              <TabsTrigger value="notas">Notas</TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Datos Personales</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {clienteCodigo && (
                    <div className="space-y-2">
                      <Label>Código</Label>
                      <Input value={clienteCodigo} readOnly className="bg-muted" />
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="nombreCliente">Nombre <span className="text-red-500">*</span></Label>
                      <Input
                        id="nombreCliente"
                        placeholder="Juan"
                        disabled={formMode === "view"}
                        value={formFields.nombre}
                        onChange={(e) => { updateFormField("nombre", e.target.value); clearFieldError("nombreCliente"); }}
                        className={fieldErrors.has("nombreCliente") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="apellidoCliente">Apellido <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                      <Input
                        id="apellidoCliente"
                        placeholder="Pérez"
                        disabled={formMode === "view"}
                        value={formFields.apellido}
                        onChange={(e) => { updateFormField("apellido", e.target.value); clearFieldError("apellidoCliente"); }}
                        className={fieldErrors.has("apellidoCliente") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="ciCliente">C.I. <span className="text-red-500">*</span></Label>
                      <Input
                        id="ciCliente"
                        placeholder="1234567"
                        disabled={formMode === "view"}
                        value={formFields.cedula}
                        onChange={(e) => { updateFormField("cedula", e.target.value); clearFieldError("ciCliente"); }}
                        className={fieldErrors.has("ciCliente") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="rucCliente">
                        R.U.C. <span className="text-muted-foreground font-normal">(opcional)</span>
                      </Label>
                      <Input
                        id="rucCliente"
                        placeholder="Ej. 80014545-3"
                        disabled={formMode === "view"}
                        value={formFields.ruc}
                        onChange={(e) => updateFormField("ruc", e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fechaNacimiento">Fecha de Nacimiento <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                      <Input
                        id="fechaNacimiento"
                        type="date"
                        disabled={formMode === "view"}
                        value={formFields.fechaNacimiento}
                        onChange={(e) => { updateFormField("fechaNacimiento", e.target.value); clearFieldError("fechaNacimiento"); }}
                        className={fieldErrors.has("fechaNacimiento") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="paisCliente">País <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                      <SearchableSelect
                        id="paisCliente"
                        value={String(clientePais || "")}
                        onValueChange={(v) => { setClientePais(v); clearFieldError("paisCliente"); }}
                        options={opcionesPaisesCliente}
                        placeholder="Seleccionar"
                        searchPlaceholder="Buscar país…"
                        disabled={formMode === "view"}
                        triggerClassName={fieldErrors.has("paisCliente") ? "border-red-500 border-2" : undefined}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="estadoCivil">Estado Civil <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                      <SearchableSelect
                        id="estadoCivil"
                        value={String(clienteEstadoCivil || "")}
                        onValueChange={(v) => { setClienteEstadoCivil(v); clearFieldError("estadoCivil"); }}
                        options={opcionesEstadoCivilCliente}
                        placeholder="Seleccionar"
                        searchPlaceholder="Buscar…"
                        disabled={formMode === "view"}
                        triggerClassName={fieldErrors.has("estadoCivil") ? "border-red-500 border-2" : undefined}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="sexoCliente">Sexo <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                      <SearchableSelect
                        id="sexoCliente"
                        value={String(clienteSexo || "")}
                        onValueChange={(v) => { setClienteSexo(v); clearFieldError("sexoCliente"); }}
                        options={opcionesSexoCliente}
                        placeholder="Seleccionar"
                        searchPlaceholder="Buscar…"
                        disabled={formMode === "view"}
                        triggerClassName={fieldErrors.has("sexoCliente") ? "border-red-500 border-2" : undefined}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="ciudadCliente">
                      Ciudad <span className="text-muted-foreground font-normal">(opcional)</span>
                    </Label>
                    <Input
                      id="ciudadCliente"
                      placeholder="Asunción"
                      disabled={formMode === "view"}
                      value={formFields.ciudad}
                      onChange={(e) => { updateFormField("ciudad", e.target.value); clearFieldError("ciudadCliente"); }}
                      className={fieldErrors.has("ciudadCliente") ? "border-red-500 border-2" : ""}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tituloCliente">Título</Label>
                    <Input
                      id="tituloCliente"
                      placeholder="Ing."
                      disabled={formMode === "view"}
                      value={formFields.titulo}
                      onChange={(e) => { updateFormField("titulo", e.target.value); clearFieldError("tituloCliente"); }}
                      className={fieldErrors.has("tituloCliente") ? "border-red-500 border-2" : ""}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="contacto" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Contacto</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="direccionParticular">Dirección particular <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                    <Input
                      id="direccionParticular"
                      placeholder="Calle y Número"
                      disabled={formMode === "view"}
                      value={formFields.direccionParticular}
                      onChange={(e) => updateFormField("direccionParticular", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="telefonoParticular">Teléfono particular <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                    <Input
                      id="telefonoParticular"
                      placeholder="021-123456"
                      disabled={formMode === "view"}
                      value={formFields.telefonoParticular}
                      onChange={(e) => updateFormField("telefonoParticular", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="direccionLaboral">Dirección laboral <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                    <Input
                      id="direccionLaboral"
                      placeholder="Calle y Número"
                      disabled={formMode === "view"}
                      value={formFields.direccionLaboral}
                      onChange={(e) => updateFormField("direccionLaboral", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="telefonoLaboral">Teléfono laboral <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                    <Input
                      id="telefonoLaboral"
                      placeholder="021-123456"
                      disabled={formMode === "view"}
                      value={formFields.telefonoLaboral}
                      onChange={(e) => updateFormField("telefonoLaboral", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="telefonoMovil">Teléfono móvil <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                    <Input
                      id="telefonoMovil"
                      placeholder="0981-123456"
                      disabled={formMode === "view"}
                      value={formFields.telefonoMovil}
                      onChange={(e) => updateFormField("telefonoMovil", e.target.value)}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="notas" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Notas</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Label htmlFor="notasCliente">Observaciones</Label>
                    <Textarea
                      id="notasCliente"
                      rows={3}
                      placeholder="Observaciones..."
                      disabled={formMode === "view"}
                      value={formFields.notas}
                      onChange={(e) => updateFormField("notas", e.target.value)}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => handleCancelar("clientes")}>
              Cancelar
            </Button>
            {formMode !== "view" && (
              <Button onClick={handleSave}>
                <Save className="mr-2 h-4 w-4" /> Guardar
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
