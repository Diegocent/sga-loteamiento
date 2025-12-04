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

  const handleSave = async () => {
    const payload = {
      nombre: (document.getElementById("nombreCobrador") as HTMLInputElement).value,
      cedula: (document.getElementById("ciCobrador") as HTMLInputElement).value,
      telefono: (document.getElementById("telefonoCobrador") as HTMLInputElement).value,
      direccion: (document.getElementById("direccionCobrador") as HTMLInputElement).value,
      iniciales: (document.getElementById("inicialesCobrador") as HTMLInputElement).value,
      activo: (document.getElementById("cobradorActivo") as HTMLInputElement)?.checked ?? true,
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
                  <Label htmlFor="nombreCobrador">Nombre *</Label>
                  <Input id="nombreCobrador" placeholder="Juan Pérez" disabled={formMode === "view"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ciCobrador">C.I. *</Label>
                  <Input id="ciCobrador" placeholder="1234567" disabled={formMode === "view"} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="telefonoCobrador">Teléfono</Label>
                  <Input id="telefonoCobrador" placeholder="0981-123456" disabled={formMode === "view"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inicialesCobrador">Iniciales</Label>
                  <Input id="inicialesCobrador" placeholder="JP" disabled={formMode === "view"} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="direccionCobrador">Dirección</Label>
                <Input id="direccionCobrador" placeholder="Calle y Número" disabled={formMode === "view"} />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="cobradorActivo"
                  defaultChecked={true}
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
            <Button onClick={handleSave}>
              <Save className="mr-2 h-4 w-4" /> Guardar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

