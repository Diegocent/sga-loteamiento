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
import { Textarea } from "@/components/ui/textarea";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { esGridLocale } from "@/lib/gridLocale";
import { Save, Plus } from "lucide-react";
import { apiService } from "@/services/api";
import { DISTRITOS_POR_DEPARTAMENTO, DEPARTAMENTOS_LIST } from "../constants";
import { fraccionesColumns } from "../columns";
import type { CatalogosContextValue } from "../types";

interface FraccionesTabProps {
  catalogos: CatalogosContextValue;
  permisos?: {
    listar: boolean;
    agregar: boolean;
    ver: boolean;
    editar: boolean;
    eliminar: boolean;
  };
}

export function FraccionesTab({ catalogos, permisos }: FraccionesTabProps) {
  // Si no se pasan permisos, asumir que todos están permitidos (compatibilidad)
  const puedeAgregar = permisos?.agregar !== false;
  const puedeVer = permisos?.ver !== false;
  const puedeEditar = permisos?.editar !== false;
  const puedeEliminar = permisos?.eliminar !== false;
  const {
    showForm,
    fracciones,
    formMode,
    fraccionDepartamento,
    setFraccionDepartamento,
    fraccionDistrito,
    setFraccionDistrito,
    distritoOptions,
    setDistritoOptions,
    fraccionPorAdministracion,
    setFraccionPorAdministracion,
    fraccionPorVenta,
    setFraccionPorVenta,
    currentRecord,
    setShowForm,
    setFormMode,
    setFracciones,
    setUpdateTarget,
    setUpdateConfirmOpen,
    handleAgregar,
    handleCancelar,
    handleCreate,
    getValue,
    getColumnsFor,
    showNotification,
  } = catalogos;

  // Calcular superficie total automáticamente
  const [superficieTotal, setSuperficieTotal] = useState<number>(0);

  useEffect(() => {
    const calcularSuperficieTotal = () => {
      const superficieLotes = Number((document.getElementById("superficieLotes") as HTMLInputElement)?.value || 0);
      const superficieCalles = Number((document.getElementById("superficieCalles") as HTMLInputElement)?.value || 0);
      const superficiePlaza = Number((document.getElementById("superficiePlaza") as HTMLInputElement)?.value || 0);
      const total = superficieLotes + superficieCalles + superficiePlaza;
      setSuperficieTotal(total);
      const superficieTotalEl = document.getElementById("superficieTotal") as HTMLInputElement;
      if (superficieTotalEl) {
        superficieTotalEl.value = total.toString();
      }
    };

    // Calcular al cargar
    calcularSuperficieTotal();

    // Agregar listeners a los campos de superficie
    const superficieLotesEl = document.getElementById("superficieLotes");
    const superficieCallesEl = document.getElementById("superficieCalles");
    const superficiePlazaEl = document.getElementById("superficiePlaza");

    const handleChange = () => calcularSuperficieTotal();

    if (superficieLotesEl) {
      superficieLotesEl.addEventListener("input", handleChange);
    }
    if (superficieCallesEl) {
      superficieCallesEl.addEventListener("input", handleChange);
    }
    if (superficiePlazaEl) {
      superficiePlazaEl.addEventListener("input", handleChange);
    }

    return () => {
      if (superficieLotesEl) {
        superficieLotesEl.removeEventListener("input", handleChange);
      }
      if (superficieCallesEl) {
        superficieCallesEl.removeEventListener("input", handleChange);
      }
      if (superficiePlazaEl) {
        superficiePlazaEl.removeEventListener("input", handleChange);
      }
    };
  }, [showForm.fracciones]);

  const handleSave = async () => {
    const payload = {
      numero: (document.getElementById("numeroFraccion") as HTMLInputElement).value,
      nombre: (document.getElementById("nombreFraccion") as HTMLInputElement).value,
      distrito: fraccionDistrito || getValue("distrito"),
      departamento: fraccionDepartamento || getValue("departamento"),
      numero_finca: (document.getElementById("numeroFinca") as HTMLInputElement).value,
      numero_padron: (document.getElementById("numeroPadron") as HTMLInputElement).value,
      cantidad_manzanas: Number((document.getElementById("numeroManzanas") as HTMLInputElement).value || 0),
      cantidad_lotes: Number((document.getElementById("numeroLotes") as HTMLInputElement).value || 0),
      superficie_lotes: Number((document.getElementById("superficieLotes") as HTMLInputElement).value || 0),
      superficie_calles: Number((document.getElementById("superficieCalles") as HTMLInputElement).value || 0),
      superficie_plaza: Number((document.getElementById("superficiePlaza") as HTMLInputElement).value || 0),
      resolucion_municipal: (document.getElementById("resolucionMunicipal") as HTMLInputElement).value,
      propietarios: (document.getElementById("propietarios") as HTMLInputElement).value,
      fecha_resolucion: getValue("fechaResolucion") || null,
      comision_administracion: fraccionPorAdministracion,
      comision_venta: fraccionPorVenta,
      cuotas_comision: (document.getElementById("cuotasComision") as HTMLInputElement).value,
      notas: (document.getElementById("notasFraccion") as HTMLInputElement).value,
    };

    const updateFraccionFn = async () => {
      try {
        await apiService.updateFraccion(currentRecord.id, payload);
        try {
          const resp = await apiService.getFracciones();
          const normalize = (r: any) => (r && r.data ? r.data : r || []);
          setFracciones(normalize(resp));
        } catch (refreshErr) {
          // ignore refresh err
        }
        setShowForm((s) => ({ ...s, fracciones: false }));
        setFormMode("create");
        showNotification("success", "Fracción actualizada correctamente", "Proceso Completado");
      } catch (err: any) {
        const body = err && err.body ? err.body : null;
        if (body && body.errors) {
          // No cerrar el formulario cuando hay errores de validación
          const errorFields = Object.keys(body.errors);
          let errorMessages: string[] = [];
          errorFields.forEach((field) => {
            const fieldMsg = body.errors[field];
            const message = Array.isArray(fieldMsg) ? fieldMsg.join(", ") : String(fieldMsg);
            errorMessages.push(message);
            // Marcar el campo con error visualmente
            const fieldIdMap: Record<string, string> = {
              numero: "numeroFraccion",
              nombre: "nombreFraccion",
            };
            const fieldId = fieldIdMap[field];
            if (fieldId) {
              const fieldEl = document.getElementById(fieldId);
              if (fieldEl) {
                fieldEl.classList.add("border-red-500", "border-2");
                setTimeout(() => {
                  fieldEl.classList.remove("border-red-500", "border-2");
                }, 5000);
                fieldEl.addEventListener("input", () => {
                  fieldEl.classList.remove("border-red-500", "border-2");
                }, { once: true });
              }
            }
          });
          const message = errorMessages.join("; ");
          showNotification("error", message, "Error al actualizar");
        } else {
          showNotification("error", "Error al actualizar la fracción");
        }
        throw err; // Re-lanzar para que no se cierre el formulario
      }
    };

    const createFraccionFn = async () => {
      await handleCreate("fracciones", payload);
    };

    try {
      if (formMode === "edit" && currentRecord && currentRecord.id) {
        setUpdateTarget({ tab: "fracciones", payload, recordId: currentRecord.id });
        setUpdateConfirmOpen(true);
        (window as any).__pendingUpdateFn = updateFraccionFn;
        (window as any).__pendingCreateFn = createFraccionFn;
      } else {
        await createFraccionFn();
      }
    } catch (err) {
      showNotification("error", "Error al guardar la fracción");
    }
  };

  return (
    <div className="space-y-6">
      {!showForm.fracciones ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Lista de Fracciones</CardTitle>
            {puedeAgregar && (
              <div>
                <Button onClick={() => handleAgregar("fracciones")}>
                  <Plus className="mr-2 h-4 w-4" />
                  Agregar Fracción
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            <div style={{ height: 500, width: "100%" }}>
              <DataGrid
                rows={fracciones}
                columns={getColumnsFor("fracciones", fraccionesColumns, permisos)}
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
              <CardTitle>Datos Generales</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="numeroFraccion">Número *</Label>
                  <Input id="numeroFraccion" placeholder="Ej: 1, 2, 3..." />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nombreFraccion">Nombre *</Label>
                  <Input id="nombreFraccion" placeholder="Ej: Fracción Norte, Fracción Sur..." />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="departamento">Departamento</Label>
                  <Select
                    value={fraccionDepartamento ?? ""}
                    onValueChange={(v) => {
                      setFraccionDepartamento(v);
                      try {
                        const depKey = Object.keys(DISTRITOS_POR_DEPARTAMENTO).find((k) => k.toLowerCase() === String(v).trim().toLowerCase()) || v;
                        const options = DISTRITOS_POR_DEPARTAMENTO[depKey] ?? [];
                        setDistritoOptions(options);
                        setFraccionDistrito("");
                      } catch (e) {
                        setDistritoOptions([]);
                      }
                    }}
                    disabled={formMode === "view"}
                  >
                    <SelectTrigger id="departamento">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {DEPARTAMENTOS_LIST.map((dep) => (
                        <SelectItem key={dep} value={dep}>
                          {dep}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="distrito">Distrito</Label>
                  <Select
                    value={fraccionDistrito ?? ""}
                    onValueChange={(v) => setFraccionDistrito(v)}
                    disabled={formMode === "view" || !fraccionDepartamento}
                  >
                    <SelectTrigger id="distrito">
                      <SelectValue placeholder={fraccionDepartamento ? "Seleccionar distrito" : "Seleccione departamento primero"} />
                    </SelectTrigger>
                    <SelectContent>
                      {(distritoOptions && distritoOptions.length > 0
                        ? distritoOptions
                        : ["(sin distritos definidos)"]
                      ).map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="numeroFinca">N° de Finca</Label>
                  <Input id="numeroFinca" placeholder="Ej: 12345" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="numeroPadron">N° de Padrón</Label>
                  <Input id="numeroPadron" placeholder="Ej: 67890" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="numeroManzanas">N° de Manzanas</Label>
                  <Input id="numeroManzanas" type="number" placeholder="Ej: 10" />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="numeroLotes">N° de Lotes</Label>
                <Input id="numeroLotes" type="number" placeholder="Ej: 120" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Superficie</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="superficieLotes">Superficie Lotes (m²)</Label>
                  <Input id="superficieLotes" type="number" placeholder="Ej: 40000" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="superficieCalles">Superficie Calles (m²)</Label>
                  <Input id="superficieCalles" type="number" placeholder="Ej: 8000" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="superficiePlaza">Superficie Plaza (m²)</Label>
                  <Input id="superficiePlaza" type="number" placeholder="Ej: 2000" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="superficieTotal">Superficie Total (m²)</Label>
                  <Input id="superficieTotal" type="number" disabled value={superficieTotal || 0} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="resolucionMunicipal">Resolución Municipal N°</Label>
                  <Input id="resolucionMunicipal" placeholder="Ej: RM-2024-001" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fechaResolucion">Fecha Resolución</Label>
                  <Input id="fechaResolucion" type="date" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Propietarios y Comisiones</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="propietarios">Propietarios</Label>
                <Input id="propietarios" placeholder="Ej: Juan Pérez, María González" />
              </div>

              <div className="flex gap-4">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="porAdministracion"
                    checked={fraccionPorAdministracion}
                    onCheckedChange={(v) => setFraccionPorAdministracion(Boolean(v))}
                    disabled={formMode === "view"}
                  />
                  <Label htmlFor="porAdministracion">Por Administración</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="porVenta"
                    checked={fraccionPorVenta}
                    onCheckedChange={(v) => setFraccionPorVenta(Boolean(v))}
                    disabled={formMode === "view"}
                  />
                  <Label htmlFor="porVenta">Por Venta</Label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="porcentajeComision">% Comisión</Label>
                  <Input id="porcentajeComision" type="number" placeholder="Ej: 5" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cuotasComision">Cuotas (separadas por -)</Label>
                  <Input id="cuotasComision" placeholder="Ej: 1-3, 5-10 (separar por -)" />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notasFraccion">Notas</Label>
                <Textarea id="notasFraccion" rows={3} placeholder="Observaciones..." />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => handleCancelar("fracciones")}>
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

