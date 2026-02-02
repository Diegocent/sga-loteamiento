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
import { vendedoresColumns } from "../columns";
import type { CatalogosContextValue } from "../types";

interface VendedoresTabProps {
  catalogos: CatalogosContextValue;
  permisos?: {
    listar: boolean;
    agregar: boolean;
    ver: boolean;
    editar: boolean;
    eliminar: boolean;
  };
}

export function VendedoresTab({ catalogos, permisos }: VendedoresTabProps) {
  const {
    showForm,
    vendedores,
    formMode,
    vendedorCodigo,
    currentRecord,
    setShowForm,
    setFormMode,
    setVendedores,
    setUpdateTarget,
    setUpdateConfirmOpen,
    handleAgregar,
    handleCancelar,
    handleCreate,
    getColumnsFor,
    showNotification,
  } = catalogos;

  // Estado local para los campos del formulario
  const [formFields, setFormFields] = useState({
    nombre: "",
    cedula: "",
    telefono: "",
    direccion: "",
    iniciales: "",
    activo: true,
  });

  const updateFormField = (field: string, value: any) => {
    setFormFields(prev => {
      const next = { ...prev, [field]: value };
      // Auto-generate initials if name changes and initials are empty or match previous auto-gen
      if (field === "nombre") {
        const currentInitials = prev.iniciales;
        const autoInitials = generateInitials(prev.nombre);
        // If current initials are empty OR they match what we would have generated for the OLD name,
        // then update them to the new name's initials.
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

  // Resetear o cargar formulario cuando se abre
  // Resetear o cargar formulario cuando se abre
  useEffect(() => {
    if (showForm.vendedores) {
      if (formMode === "create") {
        setFormFields({
          nombre: "",
          cedula: "",
          telefono: "",
          direccion: "",
          iniciales: "",
          activo: true,
        });
      } else if ((formMode === "edit" || formMode === "view") && currentRecord) {
        setFormFields({
          nombre: currentRecord.nombre ?? "",
          cedula: currentRecord.cedula ?? currentRecord.ci ?? "",
          telefono: currentRecord.telefono ?? "",
          direccion: currentRecord.direccion ?? "",
          iniciales: currentRecord.iniciales ?? "",
          activo: currentRecord.activo ?? true,
        });
      }
    }
  }, [showForm.vendedores, formMode, currentRecord]);

  const handleSave = async () => {
    // Validar campos obligatorios
    const camposObligatorios = [
      { campo: "Nombre", valor: formFields.nombre, id: "nombreVendedor" },
      { campo: "C.I.", valor: formFields.cedula, id: "ciVendedor" },
    ];

    const errores = camposObligatorios.filter(c => !c.valor || c.valor.toString().trim() === "");

    if (errores.length > 0) {
      setFieldErrors(new Set(errores.map(e => e.id)));
      showNotification("error", `Campos obligatorios vacíos: ${errores.map(e => e.campo).join(", ")}`);
      return;
    }
    setFieldErrors(new Set());

    const payload = {
      nombre: formFields.nombre.trim(),
      cedula: formFields.cedula.trim(),
      telefono: formFields.telefono.trim(),
      direccion: formFields.direccion.trim(),
      iniciales: formFields.iniciales.trim(),
      activo: formFields.activo,
    };

    const updateVendedorFn = async () => {
      await apiService.updateVendedor(currentRecord.id, payload);
      try {
        const resp = await apiService.getVendedores();
        const normalize = (r: any) => (r && r.data ? r.data : r || []);
        const raw = normalize(resp) || [];
        const mapped = raw.map((v: any) => ({
          ...v,
          codigo: v.codigo != null ? String(v.codigo) : String(v.id ?? ""),
          ci: v.cedula ?? v.ci ?? "",
          telefono: v.telefono ?? v.telefono_movil ?? v.telefono_particular ?? "",
        }));
        setVendedores(mapped);
      } catch (refreshErr) {
        // ignore refresh err
      }
      setShowForm((s) => ({ ...s, vendedores: false }));
      setFormMode("create");
      showNotification("success", "Vendedor actualizado correctamente", "Proceso Completado");
    };

    const createVendedorFn = async () => {
      await handleCreate("vendedores", payload);
    };

    try {
      if (formMode === "edit" && currentRecord && currentRecord.id) {
        setUpdateTarget({ tab: "vendedores", payload, recordId: currentRecord.id });
        setUpdateConfirmOpen(true);
        (window as any).__pendingUpdateFn = updateVendedorFn;
        (window as any).__pendingCreateFn = createVendedorFn;
      } else {
        await createVendedorFn();
      }
    } catch (err) {
      showNotification("error", "Error al guardar el vendedor");
    }
  };

  return (
    <div className="space-y-6">
      {!showForm.vendedores ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Lista de Vendedores</CardTitle>
            <div>
              <Button onClick={() => handleAgregar("vendedores")}>
                <Plus className="mr-2 h-4 w-4" />
                Agregar Vendedor
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div style={{ height: 500, width: "100%" }}>
              <DataGrid
                rows={vendedores}
                columns={getColumnsFor("vendedores", vendedoresColumns)}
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
              <CardTitle>Datos del Vendedor</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {vendedorCodigo && (
                <div className="space-y-2">
                  <Label>Código</Label>
                  <Input value={vendedorCodigo} readOnly className="bg-muted" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nombreVendedor">Nombre <span className="text-red-500">*</span></Label>
                  <Input
                    id="nombreVendedor"
                    placeholder="Juan Pérez"
                    disabled={formMode === "view"}
                    value={formFields.nombre}
                    onChange={(e) => { updateFormField("nombre", e.target.value); clearFieldError("nombreVendedor"); }}
                    className={fieldErrors.has("nombreVendedor") ? "border-red-500 border-2" : ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ciVendedor">C.I. <span className="text-red-500">*</span></Label>
                  <Input
                    id="ciVendedor"
                    placeholder="1234567"
                    disabled={formMode === "view"}
                    value={formFields.cedula}
                    onChange={(e) => { updateFormField("cedula", e.target.value); clearFieldError("ciVendedor"); }}
                    className={fieldErrors.has("ciVendedor") ? "border-red-500 border-2" : ""}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="telefonoVendedor">Teléfono</Label>
                  <Input
                    id="telefonoVendedor"
                    placeholder="0981-123456"
                    disabled={formMode === "view"}
                    value={formFields.telefono}
                    onChange={(e) => updateFormField("telefono", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inicialesVendedor">Iniciales</Label>
                  <Input
                    id="inicialesVendedor"
                    placeholder="JP"
                    disabled={formMode === "view"}
                    value={formFields.iniciales}
                    onChange={(e) => updateFormField("iniciales", e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="direccionVendedor">Dirección</Label>
                <Input
                  id="direccionVendedor"
                  placeholder="Calle y Número"
                  disabled={formMode === "view"}
                  value={formFields.direccion}
                  onChange={(e) => updateFormField("direccion", e.target.value)}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="vendedorActivo"
                  checked={formFields.activo}
                  onCheckedChange={(checked) => updateFormField("activo", Boolean(checked))}
                  disabled={formMode === "view"}
                />
                <Label htmlFor="vendedorActivo">Activo</Label>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => handleCancelar("vendedores")}>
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

