"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppDataGrid } from "@/components/AppDataGrid";
import { Save, Plus } from "lucide-react";
import { apiService } from "@/services/api";
import { getLotesColumns } from "../columns";
import type { CatalogosContextValue } from "../types";
import { asLotesArrayFromApi, mapLotesFromApi } from "../lotesCatalogMap";
import { getApiErrorMessage } from "@/lib/apiError";
import { isUserCancelledAction } from "@/lib/userCancelled";

interface LotesTabProps {
  catalogos: CatalogosContextValue;
  permisos?: {
    listar: boolean;
    agregar: boolean;
    ver: boolean;
    editar: boolean;
    eliminar: boolean;
  };
}

export function LotesTab({ catalogos, permisos }: LotesTabProps) {
  const {
    showForm,
    lotes,
    fracciones,
    formMode,
    loteDraft,
    setLoteDraft,
    currentRecord,
    setShowForm,
    setFormMode,
    setLotes,
    setActiveTab,
    setUpdateTarget,
    setUpdateConfirmOpen,
    handleAgregar,
    handleCancelar,
    handleCreate,
    getLotesColumnsFor,
    showNotification,
  } = catalogos;

  // Estado para campos con errores de validación
  const [fieldErrors, setFieldErrors] = useState<Set<string>>(new Set());

  // Tab activo del formulario
  const [activeFormTab, setActiveFormTab] = useState<string>("general");

  // Función para limpiar error de un campo específico
  const clearFieldError = (fieldId: string) => {
    setFieldErrors(prev => {
      const newSet = new Set(prev);
      newSet.delete(fieldId);
      return newSet;
    });
  };

  // Resetear o cargar formulario cuando se abre
  useEffect(() => {
    if (showForm.lotes) {
      if (formMode === "create") {
        setLoteDraft({
          fraccion__val: "",
          manzana: "",
          numero: "",
          cuenta_catastral: "",
          precio: "",
          estado: "libre",
          notas: "",
          frente: "",
          fondo: "",
          ladoA: "",
          ladoB: "",
          ladoX: "",
          superficie: "",
          lindero_norte: "",
          lindero_sur: "",
          lindero_este: "",
          lindero_oeste: "",
          activeTab: "general",
        } as any);
        setActiveFormTab("general");
      } else if ((formMode === "edit" || formMode === "view") && currentRecord) {
        setLoteDraft({
          ...currentRecord,
          fraccion__val: currentRecord.fraccion_id ? String(currentRecord.fraccion_id) : "",
          ladoA: currentRecord.lado_a,
          ladoB: currentRecord.lado_b,
          ladoX: currentRecord.lado_x,
          activeTab: "general",
        });
        setActiveFormTab("general");
      }
    }
  }, [showForm.lotes, formMode, currentRecord, setLoteDraft]);

  // Calcular superficie automáticamente cuando cambian las medidas
  useEffect(() => {
    const calcularSuperficie = () => {
      const frente = Number(loteDraft.frente || 0);
      const fondo = Number(loteDraft.fondo || 0);
      const ladoA = Number(loteDraft.ladoA || loteDraft.lado_a || 0);
      const ladoB = Number(loteDraft.ladoB || loteDraft.lado_b || 0);

      let superficie = 0;

      if (frente > 0 && fondo > 0 && ladoA > 0 && ladoB > 0) {
        // Fórmula del promedio (según imágenes adjuntas):
        // ((Frente + Fondo) / 2) * ((Lado A + Lado B) / 2)
        const promedioAncho = (frente + fondo) / 2;
        const promedioLargo = (ladoA + ladoB) / 2;
        superficie = promedioAncho * promedioLargo;
      } else if (frente > 0 && fondo > 0) {
        // Si no hay lados A y B, usar solo frente * fondo
        superficie = frente * fondo;
      }

      if (superficie > 0) {
        setLoteDraft((s) => ({ ...s, superficie: superficie }));
      }
    };

    if (showForm.lotes) {
      calcularSuperficie();
    }
  }, [loteDraft.frente, loteDraft.fondo, loteDraft.ladoA, loteDraft.lado_a, loteDraft.ladoB, loteDraft.lado_b, showForm.lotes]);

  const handleSave = async () => {
    // Validar campos obligatorios
    // Datos Generales: fraccion, manzana, numero, cuenta_catastral, precio, estado (todo menos notas)
    // Superficie: frente, fondo, lado_a, lado_b, superficie, linderos (todo menos lado_x)
    const camposObligatorios: { campo: string; valor: any; id: string; tab: string }[] = [
      // Datos Generales
      { campo: "Fracción", valor: loteDraft.fraccion__val, id: "fraccionLote", tab: "general" },
      { campo: "Manzana", valor: loteDraft.manzana, id: "manzanaLote", tab: "general" },
      { campo: "Número de Lote", valor: loteDraft.numero, id: "numeroLote", tab: "general" },
      { campo: "Cuenta Catastral", valor: loteDraft.cuenta_catastral, id: "cuentaCatastral", tab: "general" },
      { campo: "Precio", valor: loteDraft.precio, id: "precioLote", tab: "general" },
      { campo: "Estado", valor: loteDraft.estado, id: "estadoLote", tab: "general" },
      // Superficie
      { campo: "Frente", valor: loteDraft.frente, id: "frenteLote", tab: "superficie" },
      { campo: "Fondo", valor: loteDraft.fondo, id: "fondoLote", tab: "superficie" },
      { campo: "Lado A", valor: loteDraft.ladoA || loteDraft.lado_a, id: "ladoALote", tab: "superficie" },
      { campo: "Lado B", valor: loteDraft.ladoB || loteDraft.lado_b, id: "ladoBLote", tab: "superficie" },
      // Superficie se calcula automáticamente, no es obligatorio ingresarla
      { campo: "Lindero Norte", valor: loteDraft.lindero_norte, id: "linderoNorte", tab: "superficie" },
      { campo: "Lindero Sur", valor: loteDraft.lindero_sur, id: "linderoSur", tab: "superficie" },
      { campo: "Lindero Este", valor: loteDraft.lindero_este, id: "linderoEste", tab: "superficie" },
      { campo: "Lindero Oeste", valor: loteDraft.lindero_oeste, id: "linderoOeste", tab: "superficie" },
    ];

    const faltantes = camposObligatorios.filter(c => {
      if (c.valor === undefined || c.valor === null || c.valor === "") return true;
      if (typeof c.valor === "number" && c.valor === 0) return true;
      if (typeof c.valor === "string" && c.valor.trim() === "") return true;
      return false;
    });

    if (faltantes.length > 0) {
      // Marcar campos con error
      const newErrors = new Set<string>();
      faltantes.forEach(f => newErrors.add(f.id));
      setFieldErrors(newErrors);

      // Cambiar a la pestaña del primer error
      const primerError = faltantes[0];
      if (primerError) {
        setLoteDraft((s) => ({ ...s, activeTab: primerError.tab }));
      }

      const nombres = faltantes.map(f => f.campo).join(", ");
      showNotification("error", `Falta completar: ${nombres}.`, "Datos incompletos");
      return;
    }

    // Limpiar errores si todo está bien
    setFieldErrors(new Set());

    try {
      const frente = Number(loteDraft.frente || 0) || undefined;
      const fondo = Number(loteDraft.fondo || 0) || undefined;

      const payload = {
        fraccion_id: Number(loteDraft.fraccion__val) || undefined,
        manzana: loteDraft.manzana || "",
        numero: loteDraft.numero || "",
        cuenta_catastral: loteDraft.cuenta_catastral || "",
        precio: Number(loteDraft.precio || 0) || undefined,
        estado: loteDraft.estado || "",
        notas: loteDraft.notas || "",
        frente: frente,
        fondo: fondo,
        superficie: Number(loteDraft.superficie || 0) || undefined,
        lado_a: Number(loteDraft.ladoA || loteDraft.lado_a || 0) || undefined,
        lado_b: Number(loteDraft.ladoB || loteDraft.lado_b || 0) || undefined,
        lado_x: Number(loteDraft.ladoX || loteDraft.lado_x || 0) || undefined,
        lindero_norte: loteDraft.lindero_norte || "",
        lindero_sur: loteDraft.lindero_sur || "",
        lindero_este: loteDraft.lindero_este || "",
        lindero_oeste: loteDraft.lindero_oeste || "",
      };

      const updateLoteFn = async () => {
        await apiService.updateLote(currentRecord.id, payload);
        try {
          const resp = await apiService.getLotes();
          setLotes(mapLotesFromApi(asLotesArrayFromApi(resp)));
        } catch (refreshErr) {
          // ignore refresh error
        }
        setShowForm((s) => ({ ...s, lotes: false }));
        setActiveTab("lotes");
        setFormMode("create");
        setLoteDraft({} as any);
        showNotification("success", "El lote fue actualizado con éxito", "Proceso Completado");
      };

      const createLoteFn = async () => {
        await handleCreate("lotes", payload);
        // Solo limpiar si no hay errores (handleCreate maneja errores internamente)
      };

      if (formMode === "edit" && currentRecord && currentRecord.id) {
        setUpdateTarget({ tab: "lotes", payload, recordId: currentRecord.id });
        setUpdateConfirmOpen(true);
        (window as any).__pendingUpdateFn = updateLoteFn;
        (window as any).__pendingCreateFn = createLoteFn;
      } else {
        await createLoteFn();
      }
    } catch (err: unknown) {
      if (isUserCancelledAction(err)) return;
      const backendMessage = getApiErrorMessage(err, "No se pudo guardar el lote.");
      showNotification("error", `Error al guardar el lote: ${backendMessage}`);
    }
  };

  const lotesColumns = getLotesColumns(fracciones);

  return (
    <div className="space-y-6">
      {!showForm.lotes ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Lista de Lotes</CardTitle>
            <div>
              <Button onClick={() => handleAgregar("lotes")}>
                <Plus className="mr-2 h-4 w-4" />
                Agregar Lote
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div style={{ height: 500, width: "100%" }}>
              <AppDataGrid
                rows={lotes}
                columns={getLotesColumnsFor(lotesColumns)}
                getRowId={(row) => String((row as { id?: unknown }).id ?? "")}
                disableRowSelectionOnClick
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <Tabs value={activeFormTab} onValueChange={(v) => setActiveFormTab(v)}>
            <TabsList>
              <TabsTrigger value="general">General</TabsTrigger>
              <TabsTrigger value="superficie">Superficie</TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Datos Generales</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="fraccionLote">Fracción <span className="text-red-500">*</span></Label>
                      <Select
                        value={loteDraft.fraccion__val || ""}
                        onValueChange={(v) => { setLoteDraft((s) => ({ ...s, fraccion__val: v })); clearFieldError("fraccionLote"); }}
                        disabled={formMode === "view"}
                      >
                        <SelectTrigger id="fraccionLote" className={fieldErrors.has("fraccionLote") ? "border-red-500 border-2" : ""}>
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                        <SelectContent>
                          {fracciones.map((f: any) => (
                            <SelectItem key={f.id} value={String(f.id)}>
                              {f.numero} - {f.nombre}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="manzanaLote">Manzana <span className="text-red-500">*</span></Label>
                      <Input
                        id="manzanaLote"
                        value={loteDraft.manzana || ""}
                        onChange={(e) => { setLoteDraft((s) => ({ ...s, manzana: e.target.value })); clearFieldError("manzanaLote"); }}
                        disabled={formMode === "view"}
                        placeholder="Ej: 1, 1A, B2..."
                        className={fieldErrors.has("manzanaLote") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="numeroLote">Número de Lote <span className="text-red-500">*</span></Label>
                      <Input
                        id="numeroLote"
                        value={loteDraft.numero || ""}
                        onChange={(e) => { setLoteDraft((s) => ({ ...s, numero: e.target.value })); clearFieldError("numeroLote"); }}
                        disabled={formMode === "view"}
                        placeholder="Ej: 1, 2, 3..."
                        className={fieldErrors.has("numeroLote") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cuentaCatastral">Cuenta Catastral <span className="text-red-500">*</span></Label>
                      <Input
                        id="cuentaCatastral"
                        value={loteDraft.cuenta_catastral || ""}
                        onChange={(e) => {
                          let value = e.target.value.replace(/\D/g, ''); // Solo números
                          // Formato: 00-0000-00
                          if (value.length > 2) {
                            if (value.length > 6) {
                              value = value.slice(0, 2) + '-' + value.slice(2, 6) + '-' + value.slice(6, 8);
                            } else {
                              value = value.slice(0, 2) + '-' + value.slice(2);
                            }
                          }
                          setLoteDraft((s) => ({ ...s, cuenta_catastral: value }));
                          clearFieldError("cuentaCatastral");
                        }}
                        disabled={formMode === "view"}
                        placeholder="00-0000-00"
                        maxLength={10}
                        className={fieldErrors.has("cuentaCatastral") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="precioLote">Precio <span className="text-red-500">*</span></Label>
                      <NumberInput
                        id="precioLote"
                        value={loteDraft.precio || 0}
                        onChange={(value) => { setLoteDraft((s) => ({ ...s, precio: value.toString() })); clearFieldError("precioLote"); }}
                        formatOnBlur={false}
                        disabled={formMode === "view"}
                        placeholder="0"
                        className={fieldErrors.has("precioLote") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="estadoLote">Estado <span className="text-red-500">*</span></Label>
                      <Select
                        value={loteDraft.estado || ""}
                        onValueChange={(v) => { setLoteDraft((s) => ({ ...s, estado: v })); clearFieldError("estadoLote"); }}
                        disabled={formMode === "view"}
                      >
                        <SelectTrigger id="estadoLote" className={fieldErrors.has("estadoLote") ? "border-red-500 border-2" : ""}>
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="libre">Libre</SelectItem>
                          <SelectItem value="vendido">Vendido</SelectItem>
                          <SelectItem value="finalizado">Finalizado</SelectItem>
                          <SelectItem value="recuperado">Recuperado</SelectItem>
                          <SelectItem value="cancelado">Cancelado</SelectItem>
                          <SelectItem value="reservado">Reservado</SelectItem>
                          <SelectItem value="no-disponible">No Disponible</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notasLote">Notas</Label>
                    <Textarea
                      id="notasLote"
                      rows={3}
                      value={loteDraft.notas || ""}
                      onChange={(e) => setLoteDraft((s) => ({ ...s, notas: e.target.value }))}
                      disabled={formMode === "view"}
                      placeholder="Observaciones..."
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="superficie" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Medidas y Superficie</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="frenteLote">Frente (m) <span className="text-red-500">*</span></Label>
                      <NumberInput
                        id="frenteLote"
                        value={loteDraft.frente || 0}
                        onChange={(value) => { setLoteDraft((s) => ({ ...s, frente: value.toString() })); clearFieldError("frenteLote"); }}
                        formatOnBlur={false}
                        disabled={formMode === "view"}
                        placeholder="0"
                        className={fieldErrors.has("frenteLote") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fondoLote">Fondo (m) <span className="text-red-500">*</span></Label>
                      <NumberInput
                        id="fondoLote"
                        value={loteDraft.fondo || 0}
                        onChange={(value) => { setLoteDraft((s) => ({ ...s, fondo: value.toString() })); clearFieldError("fondoLote"); }}
                        formatOnBlur={false}
                        disabled={formMode === "view"}
                        placeholder="0"
                        className={fieldErrors.has("fondoLote") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="ladoALote">Lado A (m) <span className="text-red-500">*</span></Label>
                      <NumberInput
                        id="ladoALote"
                        value={loteDraft.ladoA || loteDraft.lado_a || 0}
                        onChange={(value) => { setLoteDraft((s) => ({ ...s, ladoA: value.toString(), lado_a: value.toString() })); clearFieldError("ladoALote"); }}
                        formatOnBlur={false}
                        disabled={formMode === "view"}
                        placeholder="0"
                        className={fieldErrors.has("ladoALote") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ladoBLote">Lado B (m) <span className="text-red-500">*</span></Label>
                      <NumberInput
                        id="ladoBLote"
                        value={loteDraft.ladoB || loteDraft.lado_b || 0}
                        onChange={(value) => { setLoteDraft((s) => ({ ...s, ladoB: value.toString(), lado_b: value.toString() })); clearFieldError("ladoBLote"); }}
                        formatOnBlur={false}
                        disabled={formMode === "view"}
                        placeholder="0"
                        className={fieldErrors.has("ladoBLote") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ladoXLote">Lado X (m)</Label>
                      <NumberInput
                        id="ladoXLote"
                        value={loteDraft.ladoX || loteDraft.lado_x || 0}
                        onChange={(value) => setLoteDraft((s) => ({ ...s, ladoX: value.toString(), lado_x: value.toString() }))}
                        formatOnBlur={false}
                        disabled={formMode === "view"}
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="superficieLote">Superficie (m²) <span className="text-muted-foreground text-xs">(calculado)</span></Label>
                    <NumberInput
                      id="superficieLote"
                      value={loteDraft.superficie || 0}
                      onChange={() => { }}
                      disabled={true}
                      placeholder="0"
                      className="bg-muted"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="linderoNorte">Lindero Norte <span className="text-red-500">*</span></Label>
                      <Input
                        id="linderoNorte"
                        value={loteDraft.lindero_norte || ""}
                        onChange={(e) => { setLoteDraft((s) => ({ ...s, lindero_norte: e.target.value })); clearFieldError("linderoNorte"); }}
                        disabled={formMode === "view"}
                        placeholder="Norte"
                        className={fieldErrors.has("linderoNorte") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="linderoSur">Lindero Sur <span className="text-red-500">*</span></Label>
                      <Input
                        id="linderoSur"
                        value={loteDraft.lindero_sur || ""}
                        onChange={(e) => { setLoteDraft((s) => ({ ...s, lindero_sur: e.target.value })); clearFieldError("linderoSur"); }}
                        disabled={formMode === "view"}
                        placeholder="Sur"
                        className={fieldErrors.has("linderoSur") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="linderoEste">Lindero Este <span className="text-red-500">*</span></Label>
                      <Input
                        id="linderoEste"
                        value={loteDraft.lindero_este || ""}
                        onChange={(e) => { setLoteDraft((s) => ({ ...s, lindero_este: e.target.value })); clearFieldError("linderoEste"); }}
                        disabled={formMode === "view"}
                        placeholder="Este"
                        className={fieldErrors.has("linderoEste") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="linderoOeste">Lindero Oeste <span className="text-red-500">*</span></Label>
                      <Input
                        id="linderoOeste"
                        value={loteDraft.lindero_oeste || ""}
                        onChange={(e) => { setLoteDraft((s) => ({ ...s, lindero_oeste: e.target.value })); clearFieldError("linderoOeste"); }}
                        disabled={formMode === "view"}
                        placeholder="Oeste"
                        className={fieldErrors.has("linderoOeste") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => handleCancelar("lotes")}>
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

