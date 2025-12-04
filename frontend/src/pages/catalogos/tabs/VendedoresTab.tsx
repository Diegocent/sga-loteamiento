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

  const handleSave = async () => {
    const payload = {
      nombre: (document.getElementById("nombreVendedor") as HTMLInputElement).value,
      cedula: (document.getElementById("ciVendedor") as HTMLInputElement).value,
      telefono: (document.getElementById("telefonoVendedor") as HTMLInputElement).value,
      direccion: (document.getElementById("direccionVendedor") as HTMLInputElement).value,
      iniciales: (document.getElementById("inicialesVendedor") as HTMLInputElement).value,
      activo: (document.getElementById("vendedorActivo") as HTMLInputElement)?.checked ?? true,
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
                  <Label htmlFor="nombreVendedor">Nombre *</Label>
                  <Input id="nombreVendedor" placeholder="Juan Pérez" disabled={formMode === "view"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ciVendedor">C.I. *</Label>
                  <Input id="ciVendedor" placeholder="1234567" disabled={formMode === "view"} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="telefonoVendedor">Teléfono</Label>
                  <Input id="telefonoVendedor" placeholder="0981-123456" disabled={formMode === "view"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inicialesVendedor">Iniciales</Label>
                  <Input id="inicialesVendedor" placeholder="JP" disabled={formMode === "view"} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="direccionVendedor">Dirección</Label>
                <Input id="direccionVendedor" placeholder="Calle y Número" disabled={formMode === "view"} />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="vendedorActivo"
                  defaultChecked={true}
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
            <Button onClick={handleSave}>
              <Save className="mr-2 h-4 w-4" /> Guardar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

