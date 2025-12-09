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
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataGrid } from "@mui/x-data-grid";
import { esGridLocale } from "@/lib/gridLocale";
import { Save, Plus } from "lucide-react";
import { apiService } from "@/services/api";
import { getLotesColumns } from "../columns";
import type { CatalogosContextValue } from "../types";
import { formatCurrency } from "@/lib/utils";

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

  // Calcular superficie automáticamente cuando cambian frente y fondo
  useEffect(() => {
    const calcularSuperficie = () => {
      const frente = Number(loteDraft.frente || 0);
      const fondo = Number(loteDraft.fondo || 0);
      const ladoA = Number(loteDraft.ladoA || loteDraft.lado_a || 0);
      const ladoB = Number(loteDraft.ladoB || loteDraft.lado_b || 0);
      
      let superficie = 0;
      if (frente > 0 && fondo > 0 && ladoA > 0 && ladoB > 0) {
        // Calcular como trapecio: promedio de lados paralelos por altura
        const alturaPromedio = (ladoA + ladoB) / 2;
        const basePromedio = (frente + fondo) / 2;
        superficie = basePromedio * alturaPromedio;
      } else if (frente > 0 && fondo > 0) {
        // Si no hay lados A y B, usar solo frente * fondo
        superficie = frente * fondo;
      }
      
      if (superficie > 0) {
        setLoteDraft((s) => ({ ...s, superficie: superficie.toString() }));
      }
    };

    if (showForm.lotes && (loteDraft.frente || loteDraft.fondo)) {
      calcularSuperficie();
    }
  }, [loteDraft.frente, loteDraft.fondo, loteDraft.ladoA, loteDraft.lado_a, loteDraft.ladoB, loteDraft.lado_b, showForm.lotes]);

  const handleSave = async () => {
    try {
      const frente = Number(loteDraft.frente || 0) || undefined;
      const fondo = Number(loteDraft.fondo || 0) || undefined;
      const linderoNorte = (document.getElementById("linderoNorte") as HTMLInputElement)?.value?.trim() || "";
      const linderoSur = (document.getElementById("linderoSur") as HTMLInputElement)?.value?.trim() || "";
      const linderoEste = (document.getElementById("linderoEste") as HTMLInputElement)?.value?.trim() || "";
      const linderoOeste = (document.getElementById("linderoOeste") as HTMLInputElement)?.value?.trim() || "";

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
        lindero_norte: linderoNorte,
        lindero_sur: linderoSur,
        lindero_este: linderoEste,
        lindero_oeste: linderoOeste,
      };

      const updateLoteFn = async () => {
        await apiService.updateLote(currentRecord.id, payload);
        try {
          const resp = await apiService.getLotes();
          const normalize = (r: any) => (r && r.data ? r.data : r || []);
          setLotes(normalize(resp));
        } catch (refreshErr) {
          // ignore refresh error
        }
        setShowForm((s) => ({ ...s, lotes: false }));
        setActiveTab("lotes");
        setFormMode("create");
        showNotification("success", "El lote fue actualizado con éxito", "Proceso Completado");
      };

      const createLoteFn = async () => {
        await handleCreate("lotes", payload);
      };

      if (formMode === "edit" && currentRecord && currentRecord.id) {
        setUpdateTarget({ tab: "lotes", payload, recordId: currentRecord.id });
        setUpdateConfirmOpen(true);
        (window as any).__pendingUpdateFn = updateLoteFn;
        (window as any).__pendingCreateFn = createLoteFn;
      } else {
        await createLoteFn();
      }
      setLoteDraft({} as any);
    } catch (err) {
      showNotification("error", "Error al guardar el lote");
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
              <DataGrid
                rows={lotes}
                columns={getLotesColumnsFor(lotesColumns)}
                pageSizeOptions={[10, 25, 50]}
                disableRowSelectionOnClick
                localeText={esGridLocale}
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <Tabs value={loteDraft.activeTab || "general"} onValueChange={(v) => setLoteDraft({ ...loteDraft, activeTab: v })}>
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
                      <Label htmlFor="fraccionLote">Fracción *</Label>
                      <Select
                        value={loteDraft.fraccion__val || ""}
                        onValueChange={(v) => setLoteDraft((s) => ({ ...s, fraccion__val: v }))}
                        disabled={formMode === "view"}
                      >
                        <SelectTrigger id="fraccionLote">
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
                      <Label htmlFor="manzanaLote">Manzana</Label>
                      <Input
                        id="manzanaLote"
                        value={loteDraft.manzana || ""}
                        onChange={(e) => setLoteDraft((s) => ({ ...s, manzana: e.target.value }))}
                        disabled={formMode === "view"}
                        placeholder="Ej: 1, 1A, B2..."
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="numeroLote">Número de Lote</Label>
                      <Input
                        id="numeroLote"
                        value={loteDraft.numero || ""}
                        onChange={(e) => setLoteDraft((s) => ({ ...s, numero: e.target.value }))}
                        disabled={formMode === "view"}
                        placeholder="Ej: 1, 2, 3..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cuentaCatastral">Cuenta Catastral</Label>
                      <Input
                        id="cuentaCatastral"
                        value={loteDraft.cuenta_catastral || ""}
                        onChange={(e) => {
                          let value = e.target.value.replace(/\D/g, ''); // Solo números
                          // Formato: 00-0000-00
                          if (value.length > 0) {
                            if (value.length <= 2) {
                              value = value;
                            } else if (value.length <= 6) {
                              value = value.slice(0, 2) + '-' + value.slice(2);
                            } else {
                              value = value.slice(0, 2) + '-' + value.slice(2, 6) + '-' + value.slice(6, 8);
                            }
                          }
                          setLoteDraft((s) => ({ ...s, cuenta_catastral: value }));
                        }}
                        disabled={formMode === "view"}
                        placeholder="00-0000-00"
                        maxLength={10}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="precioLote">Precio</Label>
                      {formMode === "view" ? (
                        <Input
                          id="precioLote"
                          value={loteDraft.precio ? formatCurrency(Number(loteDraft.precio)) : "0"}
                          readOnly
                        />
                      ) : (
                        <Input
                          id="precioLote"
                          type="number"
                          value={loteDraft.precio || ""}
                          onChange={(e) => setLoteDraft((s) => ({ ...s, precio: e.target.value }))}
                          placeholder="0"
                        />
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="estadoLote">Estado</Label>
                      <Select
                        value={loteDraft.estado || ""}
                        onValueChange={(v) => setLoteDraft((s) => ({ ...s, estado: v }))}
                        disabled={formMode === "view"}
                      >
                        <SelectTrigger id="estadoLote">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="libre">Libre</SelectItem>
                          <SelectItem value="vendido">Vendido</SelectItem>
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
                      <Label htmlFor="frenteLote">Frente (m)</Label>
                      <Input
                        id="frenteLote"
                        type="number"
                        value={loteDraft.frente || ""}
                        onChange={(e) => setLoteDraft((s) => ({ ...s, frente: e.target.value }))}
                        disabled={formMode === "view"}
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fondoLote">Fondo (m)</Label>
                      <Input
                        id="fondoLote"
                        type="number"
                        value={loteDraft.fondo || ""}
                        onChange={(e) => setLoteDraft((s) => ({ ...s, fondo: e.target.value }))}
                        disabled={formMode === "view"}
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="ladoALote">Lado A (m)</Label>
                      <Input
                        id="ladoALote"
                        type="number"
                        value={loteDraft.ladoA || loteDraft.lado_a || ""}
                        onChange={(e) => setLoteDraft((s) => ({ ...s, ladoA: e.target.value, lado_a: e.target.value }))}
                        disabled={formMode === "view"}
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ladoBLote">Lado B (m)</Label>
                      <Input
                        id="ladoBLote"
                        type="number"
                        value={loteDraft.ladoB || loteDraft.lado_b || ""}
                        onChange={(e) => setLoteDraft((s) => ({ ...s, ladoB: e.target.value, lado_b: e.target.value }))}
                        disabled={formMode === "view"}
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ladoXLote">Lado X (m)</Label>
                      <Input
                        id="ladoXLote"
                        type="number"
                        value={loteDraft.ladoX || loteDraft.lado_x || ""}
                        onChange={(e) => setLoteDraft((s) => ({ ...s, ladoX: e.target.value, lado_x: e.target.value }))}
                        disabled={formMode === "view"}
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="superficieLote">Superficie (m²)</Label>
                    <Input
                      id="superficieLote"
                      type="number"
                      value={loteDraft.superficie || ""}
                      onChange={(e) => setLoteDraft((s) => ({ ...s, superficie: e.target.value }))}
                      disabled={formMode === "view"}
                      placeholder="0"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="linderoNorte">Lindero Norte</Label>
                      <Input
                        id="linderoNorte"
                        value={loteDraft.lindero_norte || ""}
                        onChange={(e) => setLoteDraft((s) => ({ ...s, lindero_norte: e.target.value }))}
                        disabled={formMode === "view"}
                        placeholder="Norte"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="linderoSur">Lindero Sur</Label>
                      <Input
                        id="linderoSur"
                        value={loteDraft.lindero_sur || ""}
                        onChange={(e) => setLoteDraft((s) => ({ ...s, lindero_sur: e.target.value }))}
                        disabled={formMode === "view"}
                        placeholder="Sur"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="linderoEste">Lindero Este</Label>
                      <Input
                        id="linderoEste"
                        value={loteDraft.lindero_este || ""}
                        onChange={(e) => setLoteDraft((s) => ({ ...s, lindero_este: e.target.value }))}
                        disabled={formMode === "view"}
                        placeholder="Este"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="linderoOeste">Lindero Oeste</Label>
                      <Input
                        id="linderoOeste"
                        value={loteDraft.lindero_oeste || ""}
                        onChange={(e) => setLoteDraft((s) => ({ ...s, lindero_oeste: e.target.value }))}
                        disabled={formMode === "view"}
                        placeholder="Oeste"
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
            <Button onClick={handleSave}>
              <Save className="mr-2 h-4 w-4" /> Guardar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

