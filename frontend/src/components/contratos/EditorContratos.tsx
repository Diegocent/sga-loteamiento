"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Save, Eye, Plus, Trash2, FileText } from "lucide-react";
import { apiService } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import logoImage from "@/assets/logo.png";

interface Clausula {
  id: string;
  titulo: string;
  contenido: string;
  orden: number;
}

interface Contrato {
  tipo: "contado" | "credito";
  parteGeneral: string;
  clausulas: Clausula[];
  parteFinal: string;
}

export function EditorContratos() {
  const { user } = useAuthStore();
  const isAdmin = user?.nivelAcceso === 1;
  const [tipoContrato, setTipoContrato] = useState<"contado" | "credito">("credito");
  const [contratos, setContratos] = useState<{
    contado: Contrato;
    credito: Contrato;
  }>({
    contado: {
      tipo: "contado",
      parteGeneral: "",
      clausulas: [],
      parteFinal: "",
    },
    credito: {
      tipo: "credito",
      parteGeneral: "",
      clausulas: [],
      parteFinal: "",
    },
  });
  const [mostrarPreview, setMostrarPreview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadContratos();
  }, []);

  async function loadContratos() {
    setLoading(true);
    try {
      const config = await apiService.getConfiguracionSistema();
      const configData = (config as any)?.data || config || {};
      
      // Cargar contratos desde configuración
      const contratosConfig = configData.contratos || {};
      
      if (contratosConfig.contado) {
        setContratos((prev) => ({
          ...prev,
          contado: contratosConfig.contado,
        }));
      }
      
      if (contratosConfig.credito) {
        setContratos((prev) => ({
          ...prev,
          credito: contratosConfig.credito,
        }));
      }
    } catch (error) {
      // Error handling
    } finally {
      setLoading(false);
    }
  }

  async function saveContratos() {
    if (!isAdmin) {
      alert("Solo los administradores pueden guardar contratos");
      return;
    }

    setSaving(true);
    try {
      await apiService.updateConfiguracionSistema({
        contratos: contratos,
      });
      alert("Contratos guardados correctamente");
    } catch (error: any) {
      alert(`Error al guardar: ${error.message || "Error desconocido"}`);
    } finally {
      setSaving(false);
    }
  }

  function getContratoActual(): Contrato {
    return contratos[tipoContrato];
  }

  function updateParteGeneral(contenido: string) {
    setContratos((prev) => ({
      ...prev,
      [tipoContrato]: {
        ...prev[tipoContrato],
        parteGeneral: contenido,
      },
    }));
  }

  function updateParteFinal(contenido: string) {
    setContratos((prev) => ({
      ...prev,
      [tipoContrato]: {
        ...prev[tipoContrato],
        parteFinal: contenido,
      },
    }));
  }

  function addClausula() {
    const contrato = getContratoActual();
    const nuevaClausula: Clausula = {
      id: `clausula-${Date.now()}`,
      titulo: `CLÁUSULA ${contrato.clausulas.length + 1}:`,
      contenido: "",
      orden: contrato.clausulas.length + 1,
    };

    setContratos((prev) => ({
      ...prev,
      [tipoContrato]: {
        ...prev[tipoContrato],
        clausulas: [...prev[tipoContrato].clausulas, nuevaClausula],
      },
    }));
  }

  function updateClausula(id: string, campo: "titulo" | "contenido", valor: string) {
    setContratos((prev) => ({
      ...prev,
      [tipoContrato]: {
        ...prev[tipoContrato],
        clausulas: prev[tipoContrato].clausulas.map((c) =>
          c.id === id ? { ...c, [campo]: valor } : c
        ),
      },
    }));
  }

  function deleteClausula(id: string) {
    setContratos((prev) => ({
      ...prev,
      [tipoContrato]: {
        ...prev[tipoContrato],
        clausulas: prev[tipoContrato].clausulas
          .filter((c) => c.id !== id)
          .map((c, index) => ({ ...c, orden: index + 1 })),
      },
    }));
  }

  function reordenarClausula(id: string, direccion: "arriba" | "abajo") {
    const contrato = getContratoActual();
    const index = contrato.clausulas.findIndex((c) => c.id === id);
    if (index === -1) return;

    const nuevoIndex = direccion === "arriba" ? index - 1 : index + 1;
    if (nuevoIndex < 0 || nuevoIndex >= contrato.clausulas.length) return;

    const nuevasClausulas = [...contrato.clausulas];
    [nuevasClausulas[index], nuevasClausulas[nuevoIndex]] = [
      nuevasClausulas[nuevoIndex],
      nuevasClausulas[index],
    ];

    setContratos((prev) => ({
      ...prev,
      [tipoContrato]: {
        ...prev[tipoContrato],
        clausulas: nuevasClausulas.map((c, i) => ({ ...c, orden: i + 1 })),
      },
    }));
  }

  function renderPreview() {
    const contrato = getContratoActual();
    
    return (
      <div className="space-y-6 p-6 bg-white border rounded-lg">
        {/* Logo - No editable */}
        <div className="flex justify-center mb-4">
          <img
            src={logoImage}
            alt="Logo SERIMSA"
            className="h-16 w-auto"
            onError={(e) => {
              // Si falla, mostrar placeholder
              const target = e.target as HTMLImageElement;
              target.style.display = "none";
              const placeholder = document.createElement("div");
              placeholder.className = "h-16 w-16 bg-primary rounded flex items-center justify-center text-white font-bold text-xl";
              placeholder.textContent = "S";
              if (target.parentElement) {
                target.parentElement.appendChild(placeholder);
              }
            }}
          />
        </div>

        {/* Parte General */}
        {contrato.parteGeneral && (
          <div
            className="prose max-w-none"
            dangerouslySetInnerHTML={{ __html: contrato.parteGeneral }}
          />
        )}

        {/* Cláusulas */}
        {contrato.clausulas.map((clausula) => (
          <div key={clausula.id} className="space-y-2">
            <h3 className="font-bold text-lg">{clausula.titulo}</h3>
            <div
              className="prose max-w-none"
              dangerouslySetInnerHTML={{ __html: clausula.contenido }}
            />
          </div>
        ))}

        {/* Parte Final */}
        {contrato.parteFinal && (
          <div
            className="prose max-w-none"
            dangerouslySetInnerHTML={{ __html: contrato.parteFinal }}
          />
        )}

        {/* Espacio para Firmas - No editable */}
        <div className="mt-12 pt-8 border-t">
          <div className="grid grid-cols-2 gap-8">
            <div className="text-center">
              <div className="border-b border-gray-400 pb-2 mb-2"></div>
              <p className="font-semibold">EL VENDEDOR</p>
            </div>
            <div className="text-center">
              <div className="border-b border-gray-400 pb-2 mb-2"></div>
              <p className="font-semibold">LA COMPRADORA</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const contratoActual = getContratoActual();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Editor de Contratos</h2>
          <p className="text-muted-foreground">
            Personalice los contratos de venta por tipo de pago
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setMostrarPreview(!mostrarPreview)}
          >
            <Eye className="mr-2 h-4 w-4" />
            {mostrarPreview ? "Ocultar" : "Mostrar"} Previsualización
          </Button>
          <Button onClick={saveContratos} disabled={!isAdmin || saving}>
            <Save className="mr-2 h-4 w-4" />
            Guardar
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tipo de Contrato</CardTitle>
          <CardDescription>
            Seleccione el tipo de contrato que desea editar
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Select
            value={tipoContrato}
            onValueChange={(val: "contado" | "credito") => setTipoContrato(val)}
          >
            <SelectTrigger className="w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="credito">Contrato a Crédito</SelectItem>
              <SelectItem value="contado">Contrato al Contado</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {mostrarPreview && (
        <Card>
          <CardHeader>
            <CardTitle>Previsualización del Contrato</CardTitle>
            <CardDescription>
              Vista previa del contrato {tipoContrato === "credito" ? "a crédito" : "al contado"}
            </CardDescription>
          </CardHeader>
          <CardContent>{renderPreview()}</CardContent>
        </Card>
      )}

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList>
          <TabsTrigger value="general">Parte General</TabsTrigger>
          <TabsTrigger value="clausulas">
            Cláusulas ({contratoActual.clausulas.length})
          </TabsTrigger>
          <TabsTrigger value="final">Parte Final</TabsTrigger>
        </TabsList>

        {/* Parte General */}
        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>Parte General del Contrato</CardTitle>
              <CardDescription>
                Texto inicial del contrato (encabezado, datos de las partes, etc.)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Label>Contenido</Label>
              <ReactQuill
                theme="snow"
                value={contratoActual.parteGeneral}
                onChange={updateParteGeneral}
                modules={{
                  toolbar: [
                    [{ header: [1, 2, 3, false] }],
                    ["bold", "italic", "underline", "strike"],
                    [{ list: "ordered" }, { list: "bullet" }],
                    [{ align: [] }],
                    ["link"],
                    ["clean"],
                  ],
                }}
                className="bg-white"
              />
              <p className="text-sm text-muted-foreground mt-4">
                Variables disponibles: {"{cliente_nombre}"}, {"{cliente_apellido}"}, {"{cliente_ci}"}, {"{cliente_sexo}"}, {"{lote_numero}"}, {"{manzana_numero}"}, {"{fraccion_nombre}"}, {"{precio}"}, {"{fecha_venta}"}
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Cláusulas */}
        <TabsContent value="clausulas">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>Cláusulas del Contrato</CardTitle>
                  <CardDescription>
                    Edite cada cláusula individualmente
                  </CardDescription>
                </div>
                <Button onClick={addClausula} size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  Agregar Cláusula
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {contratoActual.clausulas.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No hay cláusulas. Haga clic en "Agregar Cláusula" para comenzar.
                </div>
              ) : (
                contratoActual.clausulas.map((clausula, index) => (
                  <Card key={clausula.id}>
                    <CardHeader>
                      <div className="flex justify-between items-center">
                        <div className="flex-1">
                          <Label>Título de la Cláusula</Label>
                          <input
                            type="text"
                            value={clausula.titulo}
                            onChange={(e) =>
                              updateClausula(clausula.id, "titulo", e.target.value)
                            }
                            className="w-full mt-1 px-3 py-2 border rounded-md"
                            placeholder="Ej: PRIMERA:, SEGUNDA:, etc."
                          />
                        </div>
                        <div className="flex gap-2 ml-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => reordenarClausula(clausula.id, "arriba")}
                            disabled={index === 0}
                          >
                            ↑
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => reordenarClausula(clausula.id, "abajo")}
                            disabled={index === contratoActual.clausulas.length - 1}
                          >
                            ↓
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => deleteClausula(clausula.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <Label>Contenido de la Cláusula</Label>
                      <ReactQuill
                        theme="snow"
                        value={clausula.contenido}
                        onChange={(valor) =>
                          updateClausula(clausula.id, "contenido", valor)
                        }
                        modules={{
                          toolbar: [
                            [{ header: [1, 2, 3, false] }],
                            ["bold", "italic", "underline", "strike"],
                            [{ list: "ordered" }, { list: "bullet" }],
                            [{ align: [] }],
                            ["link"],
                            ["clean"],
                          ],
                        }}
                        className="bg-white"
                      />
                    </CardContent>
                  </Card>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Parte Final */}
        <TabsContent value="final">
          <Card>
            <CardHeader>
              <CardTitle>Parte Final del Contrato</CardTitle>
              <CardDescription>
                Texto final del contrato (antes de las firmas)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Label>Contenido</Label>
              <ReactQuill
                theme="snow"
                value={contratoActual.parteFinal}
                onChange={updateParteFinal}
                modules={{
                  toolbar: [
                    [{ header: [1, 2, 3, false] }],
                    ["bold", "italic", "underline", "strike"],
                    [{ list: "ordered" }, { list: "bullet" }],
                    [{ align: [] }],
                    ["link"],
                    ["clean"],
                  ],
                }}
                className="bg-white"
              />
              <p className="text-sm text-muted-foreground mt-4">
                Nota: El espacio para firmas se agregará automáticamente al final.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

