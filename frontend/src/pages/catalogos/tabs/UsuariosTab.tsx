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
import { Checkbox } from "@/components/ui/checkbox";
import { DataGrid } from "@mui/x-data-grid";
import { esGridLocale } from "@/lib/gridLocale";
import { Save, Plus } from "lucide-react";
import { apiService } from "@/services/api";
import { usuariosColumns } from "../columns";
import type { CatalogosContextValue } from "../types";

interface UsuariosTabProps {
  catalogos: CatalogosContextValue;
  permisos?: {
    listar: boolean;
    agregar: boolean;
    ver: boolean;
    editar: boolean;
    eliminar: boolean;
  };
}

export function UsuariosTab({ catalogos, permisos }: UsuariosTabProps) {
  const {
    showForm,
    usuarios,
    formMode,
    usuarioCodigo,
    usuarioNivelAcceso,
    setUsuarioNivelAcceso,
    usuarioActivo,
    setUsuarioActivo,
    currentRecord,
    setShowForm,
    setFormMode,
    setUsuarios,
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
      usuario: (document.getElementById("usuarioLogin") as HTMLInputElement).value,
      nombre: (document.getElementById("nombreUsuario") as HTMLInputElement).value,
      iniciales: (document.getElementById("inicialesUsuario") as HTMLInputElement).value,
      nivel_acceso: Number(usuarioNivelAcceso || getValue("nivelAcceso") || 4),
      activo: usuarioActivo,
    };

    const updateUsuarioFn = async () => {
      await apiService.updateUsuario(currentRecord.id, payload);
      try {
        const resp = await apiService.getUsuarios();
        const normalize = (r: any) => (r && r.data ? r.data : r || []);
        const raw = normalize(resp) || [];
        const mapped = (raw || []).map((u: any) => ({
          ...u,
          codigo: u.codigo != null ? String(u.codigo) : (u.usuario ?? String(u.id ?? "")),
          nivelAcceso: u.nivel_acceso ?? u.nivelAcceso ?? 4,
        }));
        setUsuarios(mapped);
      } catch (refreshErr) {
        // ignore refresh err
      }
      setShowForm((s) => ({ ...s, usuarios: false }));
      setFormMode("create");
      showNotification("success", "Usuario actualizado correctamente", "Proceso Completado");
    };

    const createUsuarioFn = async () => {
      await handleCreate("usuarios", payload);
    };

    try {
      if (formMode === "edit" && currentRecord && currentRecord.id) {
        setUpdateTarget({ tab: "usuarios", payload, recordId: currentRecord.id });
        setUpdateConfirmOpen(true);
        (window as any).__pendingUpdateFn = updateUsuarioFn;
        (window as any).__pendingCreateFn = createUsuarioFn;
      } else {
        await createUsuarioFn();
      }
    } catch (err) {
      showNotification("error", "Error al guardar el usuario");
    }
  };

  return (
    <div className="space-y-6">
      {!showForm.usuarios ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Lista de Usuarios</CardTitle>
            <div>
              <Button onClick={() => handleAgregar("usuarios")}>
                <Plus className="mr-2 h-4 w-4" />
                Agregar Usuario
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div style={{ height: 500, width: "100%" }}>
              <DataGrid
                rows={usuarios}
                columns={getColumnsFor("usuarios", usuariosColumns)}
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
              <CardTitle>Datos del Usuario</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {usuarioCodigo && (
                <div className="space-y-2">
                  <Label>Código</Label>
                  <Input value={usuarioCodigo} readOnly className="bg-muted" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="usuarioLogin">Usuario *</Label>
                  <Input id="usuarioLogin" placeholder="jperez" disabled={formMode === "view"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nombreUsuario">Nombre *</Label>
                  <Input id="nombreUsuario" placeholder="Juan Pérez" disabled={formMode === "view"} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="inicialesUsuario">Iniciales</Label>
                  <Input id="inicialesUsuario" placeholder="JP" disabled={formMode === "view"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nivelAcceso">Nivel de Acceso</Label>
                  <Select
                    value={usuarioNivelAcceso || "4"}
                    onValueChange={(v) => setUsuarioNivelAcceso(v)}
                    disabled={formMode === "view"}
                  >
                    <SelectTrigger id="nivelAcceso">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 - Administrador</SelectItem>
                      <SelectItem value="2">2 - Supervisor</SelectItem>
                      <SelectItem value="3">3 - Operador</SelectItem>
                      <SelectItem value="4">4 - Consulta</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="usuarioActivo"
                  checked={usuarioActivo}
                  onCheckedChange={(v) => setUsuarioActivo(Boolean(v))}
                  disabled={formMode === "view"}
                />
                <Label htmlFor="usuarioActivo">Activo</Label>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => handleCancelar("usuarios")}>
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

