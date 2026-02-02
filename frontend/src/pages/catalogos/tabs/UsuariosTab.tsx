"use client";

import { useState, useEffect } from "react";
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
import { generateInitials } from "@/lib/utils";
import { Save, Plus } from "lucide-react";
import { apiService } from "@/services/api";
import { usuariosColumns } from "../columns";
import type { CatalogosContextValue } from "../types";
import { useAuthStore } from "@/store/authStore";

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
  const { user } = useAuthStore();
  const nivelAcceso = user?.nivelAcceso || (user as any)?.nivel_acceso || 4;
  const isAdmin = nivelAcceso === 1;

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
    getColumnsFor,
    showNotification,
  } = catalogos;

  // Estado local para inputs controlados
  const [formFields, setFormFields] = useState({
    usuario: "",
    nombre: "",
    cedula: "",
    iniciales: "",
    password: "",
  });

  // Helper para actualizar campos
  const updateFormField = (field: string, value: string) => {
    setFormFields(prev => {
      const next = { ...prev, [field]: value };
      // Auto-generate initials if name changes
      if (field === "nombre") {
        const currentInitials = prev.iniciales;
        const autoInitials = generateInitials(prev.nombre);
        if (!currentInitials || currentInitials === autoInitials) {
          next.iniciales = generateInitials(value);
        }
      }
      return next;
    });
  };

  // Estado para campos con errores de validación
  const [fieldErrors, setFieldErrors] = useState<Set<string>>(new Set());

  // Función para limpiar error de un campo específico
  const clearFieldError = (fieldId: string) => {
    setFieldErrors(prev => {
      const newSet = new Set(prev);
      newSet.delete(fieldId);
      return newSet;
    });
  };

  // Poblar campos cuando se edita un registro existente o resetear al crear
  useEffect(() => {
    if (showForm.usuarios) {
      if ((formMode === "edit" || formMode === "view") && currentRecord) {
        setFormFields({
          usuario: currentRecord.usuario || "",
          nombre: currentRecord.nombre || "",
          cedula: currentRecord.cedula || "",
          iniciales: currentRecord.iniciales || "",
          password: "",
        });
        setUsuarioNivelAcceso(String(currentRecord.nivel_acceso ?? currentRecord.nivelAcceso ?? 4));
        setUsuarioActivo(currentRecord.activo !== undefined ? currentRecord.activo : true);
      } else if (formMode === "create") {
        setFormFields({
          usuario: "",
          nombre: "",
          cedula: "",
          iniciales: "",
          password: "",
        });
        setUsuarioNivelAcceso("4");
        setUsuarioActivo(true);
      }
    }
  }, [showForm.usuarios, formMode, currentRecord, setUsuarioNivelAcceso, setUsuarioActivo]);

  const handleSave = async () => {
    // Validar campos obligatorios
    const camposObligatorios = [
      { campo: "Usuario", valor: formFields.usuario, id: "usuarioLogin" },
      { campo: "Nombre", valor: formFields.nombre, id: "nombreUsuario" },
      { campo: "Cédula", valor: formFields.cedula, id: "cedulaUsuario" },
    ];

    // Contraseña es obligatoria solo al crear
    if (formMode === "create") {
      camposObligatorios.push({ campo: "Contraseña", valor: formFields.password, id: "passwordUsuario" });
    }

    const errores = camposObligatorios.filter(c => !c.valor || c.valor.toString().trim() === "");

    if (errores.length > 0) {
      setFieldErrors(new Set(errores.map(e => e.id)));
      showNotification("error", `Campos obligatorios vacíos: ${errores.map(e => e.campo).join(", ")}`);
      return;
    }
    setFieldErrors(new Set());

    const payload: any = {
      usuario: formFields.usuario,
      nombre: formFields.nombre,
      cedula: formFields.cedula,
      iniciales: formFields.iniciales,
      nivel_acceso: Number(usuarioNivelAcceso || 4),
      activo: usuarioActivo,
    };

    // Solo incluir password si se está creando o si es admin editando
    if (formMode === "create" || (formMode === "edit" && isAdmin && formFields.password)) {
      payload.password = formFields.password;
    }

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
                pageSizeOptions={[10, 25, 50, 100]}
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
                  <Label htmlFor="usuarioLogin">Usuario <span className="text-red-500">*</span></Label>
                  <Input
                    id="usuarioLogin"
                    placeholder="jperez"
                    disabled={formMode === "view"}
                    value={formFields.usuario}
                    onChange={(e) => { updateFormField("usuario", e.target.value); clearFieldError("usuarioLogin"); }}
                    className={fieldErrors.has("usuarioLogin") ? "border-red-500 border-2" : ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nombreUsuario">Nombre <span className="text-red-500">*</span></Label>
                  <Input
                    id="nombreUsuario"
                    placeholder="Juan Pérez"
                    disabled={formMode === "view"}
                    value={formFields.nombre}
                    onChange={(e) => { updateFormField("nombre", e.target.value); clearFieldError("nombreUsuario"); }}
                    className={fieldErrors.has("nombreUsuario") ? "border-red-500 border-2" : ""}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cedulaUsuario">Cédula <span className="text-red-500">*</span></Label>
                  <Input
                    id="cedulaUsuario"
                    placeholder="1234567"
                    disabled={formMode === "view"}
                    value={formFields.cedula}
                    onChange={(e) => { updateFormField("cedula", e.target.value); clearFieldError("cedulaUsuario"); }}
                    className={fieldErrors.has("cedulaUsuario") ? "border-red-500 border-2" : ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inicialesUsuario">Iniciales</Label>
                  <Input
                    id="inicialesUsuario"
                    placeholder="JP"
                    disabled={formMode === "view"}
                    value={formFields.iniciales}
                    onChange={(e) => updateFormField("iniciales", e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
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

              {/* Campo de contraseña: siempre visible al crear, solo admin puede editar */}
              {(formMode === "create" || (formMode === "edit" && isAdmin)) && (
                <div className="space-y-2">
                  <Label htmlFor="passwordUsuario">
                    Contraseña {formMode === "create" ? <span className="text-red-500">*</span> : ""}
                  </Label>
                  <Input
                    id="passwordUsuario"
                    type="password"
                    placeholder={formMode === "create" ? "Ingrese la contraseña" : "Dejar vacío para no cambiar"}
                    disabled={formMode === "view"}
                    value={formFields.password}
                    onChange={(e) => { updateFormField("password", e.target.value); clearFieldError("passwordUsuario"); }}
                    className={fieldErrors.has("passwordUsuario") ? "border-red-500 border-2" : ""}
                  />
                  {formMode === "edit" && (
                    <p className="text-sm text-muted-foreground">
                      Dejar vacío para mantener la contraseña actual
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => handleCancelar("usuarios")}>
              Cancelar
            </Button>
            {formMode !== "view" && (
              <Button onClick={handleSave}>
                <Save className="mr-2 h-4 w-4" /> Guardar
              </Button>
            )}
          </div>
        </div>
      )
      }
    </div >
  );
}





