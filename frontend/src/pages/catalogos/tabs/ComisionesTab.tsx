"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    getValue,
    getColumnsFor,
    showNotification,
  } = catalogos;

  const handleSave = async () => {
    const payload = {
      codigo: comisionCodigo || getValue("codigoPlan") || "",
      descripcion: (document.getElementById("descripcionPlan") as HTMLInputElement).value,
      porcentaje: Number((document.getElementById("porcentajePlan") as HTMLInputElement).value || 0),
      cuotas: (document.getElementById("cuotasPlan") as HTMLInputElement).value,
      fecha_desde: getValue("fechaDesde") || null,
      vigente: (document.getElementById("planVigente") as HTMLInputElement)?.checked ?? true,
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
              <CardTitle>Datos del Plan de Comisión</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {comisionCodigo && (
                <div className="space-y-2">
                  <Label>Código</Label>
                  <Input value={comisionCodigo} readOnly className="bg-muted" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="codigoPlan">Código</Label>
                  <Input id="codigoPlan" placeholder="PLAN-001" disabled={formMode === "view"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="descripcionPlan">Descripción *</Label>
                  <Input id="descripcionPlan" placeholder="Plan Estándar" disabled={formMode === "view"} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="porcentajePlan">Porcentaje (%)</Label>
                  <Input id="porcentajePlan" type="number" placeholder="5" disabled={formMode === "view"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cuotasPlan">Cuotas</Label>
                  <Input id="cuotasPlan" placeholder="1,2,3-6,10" disabled={formMode === "view"} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="fechaDesde">Fecha Desde</Label>
                <Input id="fechaDesde" type="date" disabled={formMode === "view"} />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="planVigente"
                  defaultChecked={true}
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
            <Button onClick={handleSave}>
              <Save className="mr-2 h-4 w-4" /> Guardar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

