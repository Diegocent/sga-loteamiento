"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { DataGrid } from "@mui/x-data-grid";
import { esGridLocale } from "@/lib/gridLocale";
import { generateInitials } from "@/lib/utils";
import { Save, Plus } from "lucide-react";
import { apiService } from "@/services/api";
import { cobradoresColumns } from "../columns";
import type { CatalogosContextValue } from "../types";

interface CobradoresTabProps {
  catalogos: CatalogosContextValue;
  permisos?: {
    listar: boolean;
    agregar: boolean;
    ver: boolean;
    editar: boolean;
    eliminar: boolean;
  };
}

export function CobradoresTab({ catalogos, permisos }: CobradoresTabProps) {
  const {
    showForm,
    cobradores,
    formMode,
    cobradorCodigo,
    currentRecord,
    setShowForm,
    setFormMode,
    setCobradores,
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
    nombre: "",
    cedula: "",
    telefono: "",
    iniciales: "",
    direccion: "",
    activo: true,
  });

  // Helper para actualizar campos
  const updateFormField = (field: string, value: string | boolean) => {
    setFormFields(prev => {
      const next = { ...prev, [field]: value };
      // Auto-generate initials if name changes
      if (field === "nombre" && typeof value === "string") {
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

  // Poblar campos cuando se edita un registro existente
  // Poblar campos cuando se edita un registro existente o resetear al crear
  useEffect(() => {
    if (showForm.cobradores) {
      if ((formMode === "edit" || formMode === "view") && currentRecord) {
        setFormFields({
          nombre: currentRecord.nombre || "",
          cedula: currentRecord.cedula || currentRecord.ci || "",
          telefono: currentRecord.telefono || currentRecord.telefono_movil || currentRecord.telefono_particular || "",
          iniciales: currentRecord.iniciales || "",
          direccion: currentRecord.direccion || "",
          activo: currentRecord.activo !== undefined ? currentRecord.activo : true,
        });
      } else if (formMode === "create") {
        setFormFields({
          nombre: "",
          cedula: "",
          telefono: "",
          iniciales: "",
          direccion: "",
          activo: true,
        });
      }
    }
  }, [showForm.cobradores, formMode, currentRecord]);

  const handleSave = async () => {
    // Validar campos obligatorios
    const camposObligatorios = [
      { campo: "Nombre", valor: formFields.nombre, id: "nombreCobrador" },
      { campo: "C.I.", valor: formFields.cedula, id: "ciCobrador" },
    ];

    const errores = camposObligatorios.filter(c => !c.valor || c.valor.toString().trim() === "");

    if (errores.length > 0) {
      setFieldErrors(new Set(errores.map(e => e.id)));
      showNotification("error", `Campos obligatorios vacíos: ${errores.map(e => e.campo).join(", ")}`);
      return;
    }
    setFieldErrors(new Set());

    const payload = {
      nombre: formFields.nombre,
      cedula: formFields.cedula,
      telefono: formFields.telefono,
      direccion: formFields.direccion,
      iniciales: formFields.iniciales,
      activo: formFields.activo,
    };

    const updateCobradorFn = async () => {
      await apiService.updateCobrador(currentRecord.id, payload);
      try {
        const resp = await apiService.getCobradores();
        const normalize = (r: any) => (r && r.data ? r.data : r || []);
        const raw = normalize(resp) || [];
        const mapped = raw.map((c: any) => ({
          ...c,
          codigo: c.codigo != null ? String(c.codigo) : String(c.id ?? ""),
          ci: c.cedula ?? c.ci ?? "",
          telefono: c.telefono ?? c.telefono_movil ?? c.telefono_particular ?? "",
        }));
        setCobradores(mapped);
      } catch (refreshErr) {
        // ignore refresh err
      }
      setShowForm((s) => ({ ...s, cobradores: false }));
      setFormMode("create");
      showNotification("success", "Cobrador actualizado correctamente", "Proceso Completado");
    };

    const createCobradorFn = async () => {
      await handleCreate("cobradores", payload);
    };

    try {
      if (formMode === "edit" && currentRecord && currentRecord.id) {
        setUpdateTarget({ tab: "cobradores", payload, recordId: currentRecord.id });
        setUpdateConfirmOpen(true);
        (window as any).__pendingUpdateFn = updateCobradorFn;
        (window as any).__pendingCreateFn = createCobradorFn;
      } else {
        await createCobradorFn();
      }
    } catch (err) {
      showNotification("error", "Error al guardar el cobrador");
    }
  };

  return (
    <div className="space-y-6">
      {!showForm.cobradores ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Lista de Cobradores</CardTitle>
            <div>
              <Button onClick={() => handleAgregar("cobradores")}>
                <Plus className="mr-2 h-4 w-4" />
                Agregar Cobrador
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div style={{ height: 500, width: "100%" }}>
              <DataGrid
                rows={cobradores}
                columns={getColumnsFor("cobradores", cobradoresColumns)}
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
              <CardTitle>Datos del Cobrador</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {cobradorCodigo && (
                <div className="space-y-2">
                  <Label>Código</Label>
                  <Input value={cobradorCodigo} readOnly className="bg-muted" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nombreCobrador">Nombre <span className="text-red-500">*</span></Label>
                  <Input
                    id="nombreCobrador"
                    placeholder="Juan Pérez"
                    disabled={formMode === "view"}
                    value={formFields.nombre}
                    onChange={(e) => { updateFormField("nombre", e.target.value); clearFieldError("nombreCobrador"); }}
                    className={fieldErrors.has("nombreCobrador") ? "border-red-500 border-2" : ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ciCobrador">C.I. <span className="text-red-500">*</span></Label>
                  <Input
                    id="ciCobrador"
                    placeholder="1234567"
                    disabled={formMode === "view"}
                    value={formFields.cedula}
                    onChange={(e) => { updateFormField("cedula", e.target.value); clearFieldError("ciCobrador"); }}
                    className={fieldErrors.has("ciCobrador") ? "border-red-500 border-2" : ""}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="telefonoCobrador">Teléfono</Label>
                  <Input
                    id="telefonoCobrador"
                    placeholder="0981-123456"
                    disabled={formMode === "view"}
                    value={formFields.telefono}
                    onChange={(e) => updateFormField("telefono", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inicialesCobrador">Iniciales</Label>
                  <Input
                    id="inicialesCobrador"
                    placeholder="JP"
                    disabled={formMode === "view"}
                    value={formFields.iniciales}
                    onChange={(e) => updateFormField("iniciales", e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="direccionCobrador">Dirección</Label>
                <Input
                  id="direccionCobrador"
                  placeholder="Calle y Número"
                  disabled={formMode === "view"}
                  value={formFields.direccion}
                  onChange={(e) => updateFormField("direccion", e.target.value)}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="cobradorActivo"
                  checked={formFields.activo}
                  onCheckedChange={(v) => updateFormField("activo", Boolean(v))}
                  disabled={formMode === "view"}
                />
                <Label htmlFor="cobradorActivo">Activo</Label>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => handleCancelar("cobradores")}>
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

