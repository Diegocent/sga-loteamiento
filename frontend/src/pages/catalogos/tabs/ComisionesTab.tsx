"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { DataGrid } from "@mui/x-data-grid";
import { esGridLocale } from "@/lib/gridLocale";
import { Save, Plus } from "lucide-react";
import { apiService } from "@/services/api";
import { comisionesColumns } from "../columns";
import type { CatalogosContextValue } from "../types";

interface ComisionesTabProps {
  catalogos: CatalogosContextValue;
  permisos?: {
    listar: boolean;
    agregar: boolean;
    ver: boolean;
    editar: boolean;
    eliminar: boolean;
  };
}

export function ComisionesTab({ catalogos, permisos }: ComisionesTabProps) {
  const {
    showForm,
    comisiones,
    formMode,
    comisionCodigo,
    currentRecord,
    setShowForm,
    setFormMode,
    setComisiones,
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
    codigo: "",
    descripcion: "",
    porcentaje: "",
    cuotas: "",
    fechaDesde: "",
    vigente: true,
  });

  // Helper para actualizar campos
  const updateFormField = (field: string, value: string | boolean) => {
    setFormFields(prev => ({ ...prev, [field]: value }));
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
    if (showForm.comisiones) {
      if ((formMode === "edit" || formMode === "view") && currentRecord) {
        setFormFields({
          codigo: currentRecord.codigo || "",
          descripcion: currentRecord.descripcion || "",
          porcentaje: currentRecord.porcentaje != null ? String(currentRecord.porcentaje) : "",
          cuotas: currentRecord.cuotas || "",
          fechaDesde: currentRecord.fecha_desde || currentRecord.fechaDesde || "",
          vigente: currentRecord.vigente !== undefined ? currentRecord.vigente : true,
        });
      } else if (formMode === "create") {
        setFormFields({
          codigo: "",
          descripcion: "",
          porcentaje: "",
          cuotas: "",
          fechaDesde: "",
          vigente: true,
        });
      }
    }
  }, [showForm.comisiones, formMode, currentRecord]);

  const handleSave = async () => {
    // Validar campos obligatorios
    const camposObligatorios = [
      { campo: "Descripción", valor: formFields.descripcion, id: "descripcionPlan" },
    ];

    const errores = camposObligatorios.filter(c => !c.valor || c.valor.toString().trim() === "");

    if (errores.length > 0) {
      setFieldErrors(new Set(errores.map(e => e.id)));
      showNotification("error", `Campos obligatorios vacíos: ${errores.map(e => e.campo).join(", ")}`);
      return;
    }
    setFieldErrors(new Set());

    const payload = {
      codigo: comisionCodigo || formFields.codigo || "",
      descripcion: formFields.descripcion,
      porcentaje: Number(formFields.porcentaje || 0),
      cuotas: formFields.cuotas,
      fecha_desde: formFields.fechaDesde || null,
      vigente: formFields.vigente,
    };

    const updateComisionFn = async () => {
      await apiService.updateTipoComision(currentRecord.id, payload);
      try {
        const resp = await apiService.getTiposComision();
        const normalize = (r: any) => (r && r.data ? r.data : r || []);
        setComisiones(normalize(resp));
      } catch (refreshErr) {
        // ignore refresh err
      }
      setShowForm((s) => ({ ...s, comisiones: false }));
      setFormMode("create");
      showNotification("success", "Plan de comisión actualizado correctamente", "Proceso Completado");
    };

    const createComisionFn = async () => {
      await handleCreate("comisiones", payload);
    };

    try {
      if (formMode === "edit" && currentRecord && currentRecord.id) {
        setUpdateTarget({ tab: "comisiones", payload, recordId: currentRecord.id });
        setUpdateConfirmOpen(true);
        (window as any).__pendingUpdateFn = updateComisionFn;
        (window as any).__pendingCreateFn = createComisionFn;
      } else {
        await createComisionFn();
      }
    } catch (err) {
      showNotification("error", "Error al guardar el plan de comisión");
    }
  };

  return (
    <div className="space-y-6">
      {!showForm.comisiones ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Lista de Planes de Comisión</CardTitle>
            <div>
              <Button onClick={() => handleAgregar("comisiones")}>
                <Plus className="mr-2 h-4 w-4" />
                Agregar Plan
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div style={{ height: 500, width: "100%" }}>
              <DataGrid
                rows={comisiones}
                columns={getColumnsFor("comisiones", comisionesColumns)}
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
              <CardTitle>Datos del Plan de Comisión</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="codigoPlan">Código</Label>
                  <Input
                    id="codigoPlan"
                    placeholder="PLAN-001"
                    disabled={formMode === "view"}
                    value={formFields.codigo}
                    onChange={(e) => updateFormField("codigo", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="descripcionPlan">Descripción <span className="text-red-500">*</span></Label>
                  <Input
                    id="descripcionPlan"
                    placeholder="Plan Estándar"
                    disabled={formMode === "view"}
                    value={formFields.descripcion}
                    onChange={(e) => { updateFormField("descripcion", e.target.value); clearFieldError("descripcionPlan"); }}
                    className={fieldErrors.has("descripcionPlan") ? "border-red-500 border-2" : ""}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="porcentajePlan">Porcentaje (%)</Label>
                  <NumberInput
                    id="porcentajePlan"
                    placeholder="5"
                    disabled={formMode === "view"}
                    value={formFields.porcentaje}
                    onChange={(value) => updateFormField("porcentaje", value.toString())}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cuotasPlan">Cuotas</Label>
                  <Input
                    id="cuotasPlan"
                    placeholder="1-2-3 (cuotas individuales)"
                    disabled={formMode === "view"}
                    value={formFields.cuotas}
                    onChange={(e) => updateFormField("cuotas", e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="fechaDesde">Fecha Desde</Label>
                <Input
                  id="fechaDesde"
                  type="date"
                  disabled={formMode === "view"}
                  value={formFields.fechaDesde}
                  onChange={(e) => updateFormField("fechaDesde", e.target.value)}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="planVigente"
                  checked={formFields.vigente}
                  onCheckedChange={(v) => updateFormField("vigente", Boolean(v))}
                  disabled={formMode === "view"}
                />
                <Label htmlFor="planVigente">Vigente</Label>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => handleCancelar("comisiones")}>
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

