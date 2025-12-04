"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DataGrid } from "@mui/x-data-grid";
import { esGridLocale } from "@/lib/gridLocale";
import { Save, Plus } from "lucide-react";
import { apiService } from "@/services/api";
import { clientesColumns } from "../columns";
import type { CatalogosContextValue } from "../types";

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

  const handleSave = async () => {
    const payload = {
      nombre: (document.getElementById("nombreCliente") as HTMLInputElement).value,
      apellido: (document.getElementById("apellidoCliente") as HTMLInputElement).value,
      cedula: (document.getElementById("ciCliente") as HTMLInputElement).value,
      fecha_nacimiento: getValue("fechaNacimiento") || null,
      pais: clientePais || getValue("paisCliente"),
      estado_civil: clienteEstadoCivil || getValue("estadoCivil"),
      sexo: clienteSexo || getValue("sexoCliente"),
      ciudad: (document.getElementById("ciudadCliente") as HTMLInputElement).value,
      direccion_particular: (document.getElementById("direccionParticular") as HTMLInputElement).value,
      telefono_particular: (document.getElementById("telefonoParticular") as HTMLInputElement).value,
      direccion_laboral: (document.getElementById("direccionLaboral") as HTMLInputElement).value,
      telefono_laboral: (document.getElementById("telefonoLaboral") as HTMLInputElement).value,
      telefono_movil: (document.getElementById("telefonoMovil") as HTMLInputElement).value,
      titulo: (document.getElementById("tituloCliente") as HTMLInputElement).value,
      notas: (document.getElementById("notasCliente") as HTMLInputElement).value,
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
              <DataGrid
                rows={clientes}
                columns={getColumnsFor("clientes", clientesColumns)}
                pageSizeOptions={[10, 25, 50]}
                disableRowSelectionOnClick
                localeText={esGridLocale}
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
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
                  <Label htmlFor="nombreCliente">Nombre *</Label>
                  <Input id="nombreCliente" placeholder="Juan" disabled={formMode === "view"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="apellidoCliente">Apellido *</Label>
                  <Input id="apellidoCliente" placeholder="Pérez" disabled={formMode === "view"} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="ciCliente">C.I. *</Label>
                  <Input id="ciCliente" placeholder="1234567" disabled={formMode === "view"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fechaNacimiento">Fecha de Nacimiento</Label>
                  <Input id="fechaNacimiento" type="date" disabled={formMode === "view"} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="paisCliente">País</Label>
                  <Select
                    value={clientePais || ""}
                    onValueChange={(v) => setClientePais(v)}
                    disabled={formMode === "view"}
                  >
                    <SelectTrigger id="paisCliente">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {paises.map((p: any) => (
                        <SelectItem key={p.id || p.nombre} value={p.nombre || p.id}>
                          {p.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="estadoCivil">Estado Civil</Label>
                  <Select
                    value={clienteEstadoCivil || ""}
                    onValueChange={(v) => setClienteEstadoCivil(v)}
                    disabled={formMode === "view"}
                  >
                    <SelectTrigger id="estadoCivil">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="soltero">Soltero</SelectItem>
                      <SelectItem value="casado">Casado</SelectItem>
                      <SelectItem value="divorciado">Divorciado</SelectItem>
                      <SelectItem value="viudo">Viudo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sexoCliente">Sexo</Label>
                  <Select
                    value={clienteSexo || ""}
                    onValueChange={(v) => setClienteSexo(v)}
                    disabled={formMode === "view"}
                  >
                    <SelectTrigger id="sexoCliente">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="M">Masculino</SelectItem>
                      <SelectItem value="F">Femenino</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ciudadCliente">Ciudad</Label>
                <Input id="ciudadCliente" placeholder="Asunción" disabled={formMode === "view"} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tituloCliente">Título</Label>
                <Input id="tituloCliente" placeholder="Ing." disabled={formMode === "view"} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contacto</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="direccionParticular">Dirección Particular</Label>
                <Input id="direccionParticular" placeholder="Calle y Número" disabled={formMode === "view"} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="telefonoParticular">Teléfono Particular</Label>
                <Input id="telefonoParticular" placeholder="021-123456" disabled={formMode === "view"} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="direccionLaboral">Dirección Laboral</Label>
                <Input id="direccionLaboral" placeholder="Calle y Número" disabled={formMode === "view"} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="telefonoLaboral">Teléfono Laboral</Label>
                <Input id="telefonoLaboral" placeholder="021-123456" disabled={formMode === "view"} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="telefonoMovil">Teléfono Móvil</Label>
                <Input id="telefonoMovil" placeholder="0981-123456" disabled={formMode === "view"} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Label htmlFor="notasCliente">Observaciones</Label>
                <Textarea id="notasCliente" rows={3} placeholder="Observaciones..." disabled={formMode === "view"} />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => handleCancelar("clientes")}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>
              <Save className="mr-2 h-4 w-4" /> Guardar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

