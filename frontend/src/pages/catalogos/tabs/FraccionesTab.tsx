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
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppDataGrid } from "@/components/AppDataGrid";
import { Save, Plus } from "lucide-react";
import { apiService } from "@/services/api";
import { DISTRITOS_POR_DEPARTAMENTO, DEPARTAMENTOS_LIST } from "../constants";
import { fraccionesColumns } from "../columns";
import type { CatalogosContextValue } from "../types";
import { formatNumber } from "@/lib/utils";
import { getApiErrorMessage } from "@/lib/apiError"
import { isUserCancelledAction } from "@/lib/userCancelled";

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
    getColumnsFor,
    showNotification,
  } = catalogos;

  // Tab activo del formulario
  const [activeFormTab, setActiveFormTab] = useState<string>("general");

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

  // Estado local para todos los campos del formulario (evita pérdida de datos en re-renders)
  const [formFields, setFormFields] = useState({
    numero: "",
    nombre: "",
    numeroFinca: "",
    numeroPadron: "",
    numeroManzanas: "",
    numeroLotes: "",
    superficieLotes: "",
    superficieCalles: "",
    superficiePlaza: "",
    resolucionMunicipal: "",
    fechaResolucion: "",
    propietarios: "",
    porcentajeComision: "",
    porcentajeComisionCuotas: "",
    porcentajeComisionContado: "",
    cuotasComision: "",
    notas: "",
  });

  // Función para actualizar campos del formulario
  const updateFormField = (field: string, value: string) => {
    setFormFields(prev => ({ ...prev, [field]: value }));
  };

  // Resetear formulario cuando se abre para crear nuevo
  // Resetear formulario cuando se abre para crear nuevo
  useEffect(() => {
    if (showForm.fracciones) {
      if (formMode === "create") {
        setFormFields({
          numero: "",
          nombre: "",
          numeroFinca: "",
          numeroPadron: "",
          numeroManzanas: "",
          numeroLotes: "",
          superficieLotes: "",
          superficieCalles: "",
          superficiePlaza: "",
          resolucionMunicipal: "",
          fechaResolucion: "",
          propietarios: "",
          porcentajeComision: "",
          porcentajeComisionCuotas: "",
          porcentajeComisionContado: "",
          cuotasComision: "",
          notas: "",
        });
        setFraccionDepartamento("");
        setFraccionDistrito("");
        setDistritoOptions([]);
        setFraccionPorAdministracion(false);
        setFraccionPorVenta(false);
        setActiveFormTab("general");
      } else if ((formMode === "edit" || formMode === "view") && currentRecord) {
        // Cargar datos del registro actual
        setFormFields({
          numero: currentRecord.numero ?? "",
          nombre: currentRecord.nombre ?? "",
          numeroFinca: currentRecord.numero_finca ?? "",
          numeroPadron: currentRecord.numero_padron ?? "",
          numeroManzanas: currentRecord.cantidad_manzanas?.toString() ?? "",
          numeroLotes: currentRecord.cantidad_lotes?.toString() ?? "",
          superficieLotes: currentRecord.superficie_lotes?.toString() ?? "",
          superficieCalles: currentRecord.superficie_calles?.toString() ?? "",
          superficiePlaza: currentRecord.superficie_plaza?.toString() ?? "",
          resolucionMunicipal: currentRecord.resolucion_municipal ?? "",
          fechaResolucion: currentRecord.fecha_resolucion ?? "",
          propietarios: currentRecord.propietarios ?? "",
          porcentajeComision: (currentRecord.comision_administracion || currentRecord.comision_venta || 0).toString(),
          porcentajeComisionCuotas: (currentRecord.comision_administracion_cuotas ?? currentRecord.comision_administracion ?? "").toString(),
          porcentajeComisionContado: (currentRecord.comision_administracion_contado ?? currentRecord.comision_administracion ?? "").toString(),
          cuotasComision: currentRecord.cuotas_comision ?? "",
          notas: currentRecord.notas ?? "",
        });
        setFraccionDepartamento(currentRecord.departamento ?? "");
        setFraccionDistrito(currentRecord.distrito ?? "");
        // Si tiene comision_administracion > 0, es por administración
        // Si tiene comision_venta > 0, es por venta
        const tieneComisionAdmin =
          (currentRecord.comision_administracion ?? 0) > 0 ||
          (currentRecord.comision_administracion_cuotas ?? 0) > 0 ||
          (currentRecord.comision_administracion_contado ?? 0) > 0;
        const tieneComisionVenta = (currentRecord.comision_venta ?? 0) > 0;
        setFraccionPorAdministracion(tieneComisionAdmin);
        setFraccionPorVenta(tieneComisionVenta);
        setActiveFormTab("general");
      }
    }
  }, [showForm.fracciones, formMode, currentRecord, setFraccionDepartamento, setFraccionDistrito, setDistritoOptions, setFraccionPorAdministracion, setFraccionPorVenta]);

  // Calcular superficie total automáticamente
  const [superficieTotal, setSuperficieTotal] = useState<number>(0);

  // Calcular superficie total cuando cambian los valores
  useEffect(() => {
    const lotes = Number(formFields.superficieLotes) || 0;
    const calles = Number(formFields.superficieCalles) || 0;
    const plaza = Number(formFields.superficiePlaza) || 0;
    setSuperficieTotal(lotes + calles + plaza);
  }, [formFields.superficieLotes, formFields.superficieCalles, formFields.superficiePlaza]);

  const handleSave = async () => {
    // Obtener valores del estado local
    const numero = formFields.numero.trim();
    const nombre = formFields.nombre.trim();
    const departamento = fraccionDepartamento || "";
    const distrito = fraccionDistrito || "";
    const numeroFinca = formFields.numeroFinca.trim();
    const numeroPadron = formFields.numeroPadron.trim();
    const numeroManzanas = formFields.numeroManzanas.trim();
    const numeroLotes = formFields.numeroLotes.trim();
    const superficieLotes = formFields.superficieLotes.trim();
    const superficieCalles = formFields.superficieCalles.trim();
    const superficiePlaza = formFields.superficiePlaza.trim();
    const resolucionMunicipal = formFields.resolucionMunicipal.trim();
    const fechaResolucion = formFields.fechaResolucion.trim();
    const propietarios = formFields.propietarios.trim();

    // Validar campos obligatorios
    const camposObligatorios: { campo: string; valor: string; id: string; tab: string }[] = [
      // Datos Generales
      { campo: "Número", valor: numero, id: "numeroFraccion", tab: "general" },
      { campo: "Nombre", valor: nombre, id: "nombreFraccion", tab: "general" },
      { campo: "Departamento", valor: departamento, id: "departamento", tab: "general" },
      { campo: "Distrito", valor: distrito, id: "distrito", tab: "general" },
      { campo: "N° de Finca", valor: numeroFinca, id: "numeroFinca", tab: "general" },
      { campo: "N° de Padrón", valor: numeroPadron, id: "numeroPadron", tab: "general" },
      { campo: "N° de Manzanas", valor: numeroManzanas, id: "numeroManzanas", tab: "general" },
      { campo: "N° de Lotes", valor: numeroLotes, id: "numeroLotes", tab: "general" },
      // Superficie
      { campo: "Superficie Lotes", valor: superficieLotes, id: "superficieLotes", tab: "superficie" },
      { campo: "Superficie Calles", valor: superficieCalles, id: "superficieCalles", tab: "superficie" },
      { campo: "Superficie Plaza", valor: superficiePlaza, id: "superficiePlaza", tab: "superficie" },
      { campo: "Resolución Municipal", valor: resolucionMunicipal, id: "resolucionMunicipal", tab: "superficie" },
      { campo: "Fecha Resolución", valor: fechaResolucion, id: "fechaResolucion", tab: "superficie" },
      // Propietarios
      { campo: "Propietarios", valor: propietarios, id: "propietarios", tab: "propietarios" },
    ];

    const camposFaltantes = camposObligatorios.filter(c => !c.valor);

    if (camposFaltantes.length > 0) {
      // Cambiar a la pestaña del primer campo faltante
      const primerCampoFaltante = camposFaltantes[0];
      setActiveFormTab(primerCampoFaltante.tab);

      // Marcar visualmente los campos faltantes usando estado
      const errorFields = new Set(camposFaltantes.map(c => c.id));
      setFieldErrors(errorFields);

      // Mostrar mensaje con los campos faltantes
      const nombresCampos = camposFaltantes.map(c => c.campo).join(", ");
      showNotification("error", `Los siguientes campos son obligatorios: ${nombresCampos}`, "Campos Obligatorios");
      return;
    }

    // Limpiar errores si pasa la validación
    setFieldErrors(new Set());

    const payload = {
      numero: numero,
      nombre: nombre,
      distrito: distrito,
      departamento: departamento,
      numero_finca: numeroFinca,
      numero_padron: numeroPadron,
      cantidad_manzanas: Number(numeroManzanas),
      cantidad_lotes: Number(numeroLotes),
      superficie_lotes: Number(superficieLotes),
      superficie_calles: Number(superficieCalles),
      superficie_plaza: Number(superficiePlaza),
      resolucion_municipal: resolucionMunicipal,
      propietarios: propietarios,
      fecha_resolucion: fechaResolucion || null,
      comision_administracion: fraccionPorAdministracion
        ? (Number(formFields.porcentajeComisionCuotas) || Number(formFields.porcentajeComisionContado) || Number(formFields.porcentajeComision) || 0)
        : 0,
      comision_administracion_cuotas: fraccionPorAdministracion ? (Number(formFields.porcentajeComisionCuotas) || undefined) : undefined,
      comision_administracion_contado: fraccionPorAdministracion ? (Number(formFields.porcentajeComisionContado) || undefined) : undefined,
      comision_venta: fraccionPorVenta ? Number(formFields.porcentajeComision) || 0 : 0,
      cuotas_comision: formFields.cuotasComision,
      notas: formFields.notas,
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
          const errorFieldIds = Object.keys(body.errors);
          const errorMessages: string[] = [];
          const fieldIdMap: Record<string, string> = {
            numero: "numeroFraccion",
            nombre: "nombreFraccion",
          };
          const newFieldErrors = new Set<string>();

          errorFieldIds.forEach((field) => {
            const fieldMsg = body.errors[field];
            const message = Array.isArray(fieldMsg) ? fieldMsg.join(", ") : String(fieldMsg);
            errorMessages.push(message);
            // Marcar el campo con error visualmente usando estado
            const fieldId = fieldIdMap[field];
            if (fieldId) {
              newFieldErrors.add(fieldId);
            }
          });

          setFieldErrors(newFieldErrors);
          const message = errorMessages.join("; ");
          showNotification("error", message, "Error al actualizar");
        } else {
          const backendMessage = getApiErrorMessage(err, "No se pudo actualizar la fracción.");
          showNotification("error", `Error al actualizar la fracción: ${backendMessage}`);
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
    } catch (err: unknown) {
      if (isUserCancelledAction(err)) return
      const backendMessage = getApiErrorMessage(err, "No se pudo guardar la fracción.");
      showNotification("error", `Error al guardar la fracción: ${backendMessage}`);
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
              <AppDataGrid
                rows={fracciones}
                columns={getColumnsFor("fracciones", fraccionesColumns, permisos)}
                disableRowSelectionOnClick
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <Tabs value={activeFormTab} onValueChange={setActiveFormTab}>
            <TabsList>
              <TabsTrigger value="general">Datos Generales</TabsTrigger>
              <TabsTrigger value="superficie">Superficie</TabsTrigger>
              <TabsTrigger value="propietarios">Propietarios</TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Datos Generales</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="numeroFraccion">Número <span className="text-red-500">*</span></Label>
                      <Input
                        id="numeroFraccion"
                        placeholder="Ej: 1, 2, 3..."
                        disabled={formMode === "view"}
                        value={formFields.numero}
                        onChange={(e) => { updateFormField("numero", e.target.value); clearFieldError("numeroFraccion"); }}
                        className={fieldErrors.has("numeroFraccion") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="nombreFraccion">Nombre <span className="text-red-500">*</span></Label>
                      <Input
                        id="nombreFraccion"
                        placeholder="Ej: Fracción Norte, Fracción Sur..."
                        disabled={formMode === "view"}
                        value={formFields.nombre}
                        onChange={(e) => { updateFormField("nombre", e.target.value); clearFieldError("nombreFraccion"); }}
                        className={fieldErrors.has("nombreFraccion") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="departamento">Departamento <span className="text-red-500">*</span></Label>
                      <Select
                        value={fraccionDepartamento ?? ""}
                        onValueChange={(v) => {
                          setFraccionDepartamento(v);
                          clearFieldError("departamento");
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
                        <SelectTrigger id="departamento" className={fieldErrors.has("departamento") ? "border-red-500 border-2" : ""}>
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
                      <Label htmlFor="distrito">Distrito <span className="text-red-500">*</span></Label>
                      <Select
                        value={fraccionDistrito ?? ""}
                        onValueChange={(v) => { setFraccionDistrito(v); clearFieldError("distrito"); }}
                        disabled={formMode === "view" || !fraccionDepartamento}
                      >
                        <SelectTrigger id="distrito" className={fieldErrors.has("distrito") ? "border-red-500 border-2" : ""}>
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

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="numeroFinca">N° de Finca <span className="text-red-500">*</span></Label>
                      <Input
                        id="numeroFinca"
                        placeholder="Ej: 12345"
                        disabled={formMode === "view"}
                        value={formFields.numeroFinca}
                        onChange={(e) => { updateFormField("numeroFinca", e.target.value); clearFieldError("numeroFinca"); }}
                        className={fieldErrors.has("numeroFinca") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="numeroPadron">N° de Padrón <span className="text-red-500">*</span></Label>
                      <Input
                        id="numeroPadron"
                        placeholder="Ej: 67890"
                        disabled={formMode === "view"}
                        value={formFields.numeroPadron}
                        onChange={(e) => { updateFormField("numeroPadron", e.target.value); clearFieldError("numeroPadron"); }}
                        className={fieldErrors.has("numeroPadron") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="numeroManzanas">N° de Manzanas <span className="text-red-500">*</span></Label>
                      <Input
                        id="numeroManzanas"
                        type="number"
                        placeholder="Ej: 10"
                        disabled={formMode === "view"}
                        value={formFields.numeroManzanas}
                        onChange={(e) => { updateFormField("numeroManzanas", e.target.value); clearFieldError("numeroManzanas"); }}
                        className={fieldErrors.has("numeroManzanas") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="numeroLotes">N° de Lotes <span className="text-red-500">*</span></Label>
                      <Input
                        id="numeroLotes"
                        type="number"
                        placeholder="Ej: 120"
                        disabled={formMode === "view"}
                        value={formFields.numeroLotes}
                        onChange={(e) => { updateFormField("numeroLotes", e.target.value); clearFieldError("numeroLotes"); }}
                        className={fieldErrors.has("numeroLotes") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="superficie" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Superficie</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="superficieLotes">Superficie Lotes (m²) <span className="text-red-500">*</span></Label>
                      <NumberInput
                        id="superficieLotes"
                        placeholder="Ej: 40000"
                        disabled={formMode === "view"}
                        value={formFields.superficieLotes}
                        onChange={(value) => { updateFormField("superficieLotes", value.toString()); clearFieldError("superficieLotes"); }}
                        className={fieldErrors.has("superficieLotes") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="superficieCalles">Superficie Calles (m²) <span className="text-red-500">*</span></Label>
                      <NumberInput
                        id="superficieCalles"
                        placeholder="Ej: 8000"
                        disabled={formMode === "view"}
                        value={formFields.superficieCalles}
                        onChange={(value) => { updateFormField("superficieCalles", value.toString()); clearFieldError("superficieCalles"); }}
                        className={fieldErrors.has("superficieCalles") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="superficiePlaza">Superficie Plaza (m²) <span className="text-red-500">*</span></Label>
                      <NumberInput
                        id="superficiePlaza"
                        placeholder="Ej: 2000"
                        disabled={formMode === "view"}
                        value={formFields.superficiePlaza}
                        onChange={(value) => { updateFormField("superficiePlaza", value.toString()); clearFieldError("superficiePlaza"); }}
                        className={fieldErrors.has("superficiePlaza") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="superficieTotal">Superficie Total (m²) <span className="text-red-500">*</span></Label>
                      <Input id="superficieTotal" value={formatNumber(superficieTotal)} disabled className="bg-muted" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="resolucionMunicipal">Resolución Municipal N° <span className="text-red-500">*</span></Label>
                      <Input
                        id="resolucionMunicipal"
                        placeholder="Ej: RM-2024-001"
                        disabled={formMode === "view"}
                        value={formFields.resolucionMunicipal}
                        onChange={(e) => { updateFormField("resolucionMunicipal", e.target.value); clearFieldError("resolucionMunicipal"); }}
                        className={fieldErrors.has("resolucionMunicipal") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fechaResolucion">Fecha Resolución <span className="text-red-500">*</span></Label>
                      <Input
                        id="fechaResolucion"
                        type="date"
                        disabled={formMode === "view"}
                        value={formFields.fechaResolucion}
                        onChange={(e) => { updateFormField("fechaResolucion", e.target.value); clearFieldError("fechaResolucion"); }}
                        className={fieldErrors.has("fechaResolucion") ? "border-red-500 border-2" : ""}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="propietarios" className="space-y-4 pt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Propietarios y Comisiones</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="propietarios">Propietarios <span className="text-red-500">*</span></Label>
                    <Input
                      id="propietarios"
                      placeholder="Ej: Juan Pérez, María González"
                      disabled={formMode === "view"}
                      value={formFields.propietarios}
                      onChange={(e) => { updateFormField("propietarios", e.target.value); clearFieldError("propietarios"); }}
                      className={fieldErrors.has("propietarios") ? "border-red-500 border-2" : ""}
                    />
                  </div>

                  <div className="flex gap-6">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="porAdministracion"
                        checked={fraccionPorAdministracion}
                        onCheckedChange={(v) => setFraccionPorAdministracion(Boolean(v))}
                        disabled={formMode === "view"}
                      />
                      <Label htmlFor="porAdministracion" className="cursor-pointer">Por Administración</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="porVenta"
                        checked={fraccionPorVenta}
                        onCheckedChange={(v) => setFraccionPorVenta(Boolean(v))}
                        disabled={formMode === "view"}
                      />
                      <Label htmlFor="porVenta" className="cursor-pointer">Por Venta</Label>
                    </div>
                  </div>

                  {fraccionPorAdministracion && (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="porcentajeComisionCuotas">% Comisión a cuotas</Label>
                        <Input
                          id="porcentajeComisionCuotas"
                          type="number"
                          placeholder="Ej: 5"
                          disabled={formMode === "view"}
                          value={formFields.porcentajeComisionCuotas}
                          onChange={(e) => updateFormField("porcentajeComisionCuotas", e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="porcentajeComisionContado">% Comisión al contado</Label>
                        <Input
                          id="porcentajeComisionContado"
                          type="number"
                          placeholder="Ej: 3"
                          disabled={formMode === "view"}
                          value={formFields.porcentajeComisionContado}
                          onChange={(e) => updateFormField("porcentajeComisionContado", e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                  {fraccionPorVenta && (
                    <div className="space-y-2">
                      <Label htmlFor="porcentajeComision">% Comisión por venta</Label>
                      <Input
                        id="porcentajeComision"
                        type="number"
                        placeholder="Ej: 5"
                        disabled={formMode === "view"}
                        value={formFields.porcentajeComision}
                        onChange={(e) => updateFormField("porcentajeComision", e.target.value)}
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="cuotasComision">Cuotas para Comisión (por venta: cuotas 100% inmobiliaria)</Label>
                    <Input
                      id="cuotasComision"
                      placeholder="1-2-3 (cuotas individuales)"
                      disabled={formMode === "view"}
                      value={formFields.cuotasComision}
                      onChange={(e) => updateFormField("cuotasComision", e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notasFraccion">Notas</Label>
                    <Textarea
                      id="notasFraccion"
                      rows={4}
                      placeholder="Observaciones adicionales..."
                      disabled={formMode === "view"}
                      value={formFields.notas}
                      onChange={(e) => updateFormField("notas", e.target.value)}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setActiveFormTab("general"); handleCancelar("fracciones"); }}>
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

