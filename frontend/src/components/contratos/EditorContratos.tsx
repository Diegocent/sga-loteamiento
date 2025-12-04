"use client";

import { useState, useEffect, useRef } from "react";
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
import { Save, Eye, Plus, Trash2 } from "lucide-react";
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
  // El backend devuelve nivel_acceso (snake_case), normalizar a nivelAcceso
  const nivelAcceso = user?.nivelAcceso || (user as any)?.nivel_acceso || 4;
  const isAdmin = nivelAcceso === 1;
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
  const [hasChanges, setHasChanges] = useState(false);
  const [initialContratos, setInitialContratos] = useState<{
    contado: Contrato;
    credito: Contrato;
  } | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadContratos();
  }, []);

  // Detectar cambios comparando contratos actuales con iniciales
  useEffect(() => {
    if (initialContratos && !loading) {
      try {
        // Normalizar los objetos antes de comparar (eliminar propiedades undefined)
        const normalizar = (obj: unknown) => {
          return JSON.parse(JSON.stringify(obj, (key, value) => {
            return value === undefined ? null : value;
          }));
        };
        
        const contratosNormalizados = normalizar(contratos);
        const inicialesNormalizados = normalizar(initialContratos);
        
        const contratosStr = JSON.stringify(contratosNormalizados, null, 2);
        const inicialesStr = JSON.stringify(inicialesNormalizados, null, 2);
        const hayCambios = contratosStr !== inicialesStr;
        
        // Debug: solo en desarrollo
        if (process.env.NODE_ENV === 'development' && hayCambios) {
          console.log("Cambios detectados en contratos");
        }
        
        setHasChanges(hayCambios);
      } catch (error) {
        // Si hay error en la comparación, mantener el estado actual
        console.error("Error al comparar contratos:", error);
      }
    } else if (!initialContratos && !loading) {
      // Si no hay estado inicial pero ya terminó de cargar, no hay cambios
      setHasChanges(false);
    }
  }, [contratos, initialContratos, loading]);

  // Efecto para aplicar estilos de alineación después de renderizar el preview
  useEffect(() => {
    if (mostrarPreview && previewRef.current) {
      // Buscar todos los elementos con clases de alineación de Quill
      const elementsWithAlign = previewRef.current.querySelectorAll('[class*="ql-align"]');
      elementsWithAlign.forEach((el) => {
        const htmlEl = el as HTMLElement;
        if (htmlEl.classList.contains('ql-align-justify')) {
          htmlEl.style.setProperty('text-align', 'justify', 'important');
        } else if (htmlEl.classList.contains('ql-align-left')) {
          htmlEl.style.setProperty('text-align', 'left', 'important');
        } else if (htmlEl.classList.contains('ql-align-right')) {
          htmlEl.style.setProperty('text-align', 'right', 'important');
        } else if (htmlEl.classList.contains('ql-align-center')) {
          htmlEl.style.setProperty('text-align', 'center', 'important');
        }
      });

      // Asegurar que los elementos con estilos inline de text-align se mantengan
      const elementsWithStyle = previewRef.current.querySelectorAll('[style*="text-align"]');
      elementsWithStyle.forEach((el) => {
        const htmlEl = el as HTMLElement;
        const style = htmlEl.getAttribute('style') || '';
        if (style.includes('text-align')) {
          const match = style.match(/text-align\s*:\s*([^;]+)/i);
          if (match && match[1]) {
            const alignValue = match[1].trim();
            htmlEl.style.setProperty('text-align', alignValue, 'important');
          }
        }
      });
    }
  }, [mostrarPreview, contratos]);

  async function loadContratos() {
    setLoading(true);
    try {
      const config = await apiService.getConfiguracionSistema();
      const configData = (config as { data?: Record<string, unknown> })?.data || config || {};
      
      // Cargar contratos desde configuración
      const contratosConfig = (configData.contratos as { contado?: Contrato; credito?: Contrato }) || {};
      
      // Importar contratos por defecto
      const { CONTRATO_DEFAULT_CREDITO, CONTRATO_DEFAULT_CONTADO } = await import("@/lib/contratoDefault");
      
      // Construir contratos finales: primero intentar desde BD, si no hay usar por defecto
      const contratosFinales = {
        contado: contratosConfig.contado || CONTRATO_DEFAULT_CONTADO,
        credito: contratosConfig.credito || CONTRATO_DEFAULT_CREDITO,
      };
      
      // Establecer contratos y estado inicial
      setContratos(contratosFinales);
      setInitialContratos(JSON.parse(JSON.stringify(contratosFinales))); // Deep copy
      setHasChanges(false);
    } catch (error) {
      // Error handling - usar contratos por defecto
      const { CONTRATO_DEFAULT_CREDITO, CONTRATO_DEFAULT_CONTADO } = await import("@/lib/contratoDefault");
      const contratosDefault = {
        contado: CONTRATO_DEFAULT_CONTADO,
        credito: CONTRATO_DEFAULT_CREDITO,
      };
      setContratos(contratosDefault);
      setInitialContratos(JSON.parse(JSON.stringify(contratosDefault))); // Deep copy
      setHasChanges(false);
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
      // Actualizar estado inicial después de guardar
      setInitialContratos(JSON.parse(JSON.stringify(contratos))); // Deep copy
      setHasChanges(false);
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
    setContratos((prev) => {
      const nuevos = {
        ...prev,
        [tipoContrato]: {
          ...prev[tipoContrato],
          parteGeneral: contenido,
        },
      };
      // Marcar cambios inmediatamente
      if (initialContratos) {
        const nuevosStr = JSON.stringify(nuevos);
        const inicialesStr = JSON.stringify(initialContratos);
        setHasChanges(nuevosStr !== inicialesStr);
      }
      return nuevos;
    });
  }

  function updateParteFinal(contenido: string) {
    setContratos((prev) => {
      const nuevos = {
        ...prev,
        [tipoContrato]: {
          ...prev[tipoContrato],
          parteFinal: contenido,
        },
      };
      // Marcar cambios inmediatamente
      if (initialContratos) {
        const nuevosStr = JSON.stringify(nuevos);
        const inicialesStr = JSON.stringify(initialContratos);
        setHasChanges(nuevosStr !== inicialesStr);
      }
      return nuevos;
    });
  }

  function addClausula() {
    const contrato = getContratoActual();
    const nuevaClausula: Clausula = {
      id: `clausula-${Date.now()}`,
      titulo: `CLÁUSULA ${contrato.clausulas.length + 1}:`,
      contenido: "",
      orden: contrato.clausulas.length + 1,
    };

    setContratos((prev) => {
      const nuevos = {
        ...prev,
        [tipoContrato]: {
          ...prev[tipoContrato],
          clausulas: [...prev[tipoContrato].clausulas, nuevaClausula],
        },
      };
      // Marcar cambios inmediatamente
      if (initialContratos) {
        const nuevosStr = JSON.stringify(nuevos);
        const inicialesStr = JSON.stringify(initialContratos);
        setHasChanges(nuevosStr !== inicialesStr);
      }
      return nuevos;
    });
  }

  function updateClausula(id: string, campo: "titulo" | "contenido", valor: string) {
    setContratos((prev) => {
      const nuevos = {
        ...prev,
        [tipoContrato]: {
          ...prev[tipoContrato],
          clausulas: prev[tipoContrato].clausulas.map((c) =>
            c.id === id ? { ...c, [campo]: valor } : c
          ),
        },
      };
      // Marcar cambios inmediatamente
      if (initialContratos) {
        const nuevosStr = JSON.stringify(nuevos);
        const inicialesStr = JSON.stringify(initialContratos);
        setHasChanges(nuevosStr !== inicialesStr);
      }
      return nuevos;
    });
  }

  function deleteClausula(id: string) {
    setContratos((prev) => {
      const nuevos = {
        ...prev,
        [tipoContrato]: {
          ...prev[tipoContrato],
          clausulas: prev[tipoContrato].clausulas
            .filter((c) => c.id !== id)
            .map((c, index) => ({ ...c, orden: index + 1 })),
        },
      };
      // Marcar cambios inmediatamente
      if (initialContratos) {
        const nuevosStr = JSON.stringify(nuevos);
        const inicialesStr = JSON.stringify(initialContratos);
        setHasChanges(nuevosStr !== inicialesStr);
      }
      return nuevos;
    });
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

    setContratos((prev) => {
      const nuevos = {
        ...prev,
        [tipoContrato]: {
          ...prev[tipoContrato],
          clausulas: nuevasClausulas.map((c, i) => ({ ...c, orden: i + 1 })),
        },
      };
      // Marcar cambios inmediatamente
      if (initialContratos) {
        const nuevosStr = JSON.stringify(nuevos);
        const inicialesStr = JSON.stringify(initialContratos);
        setHasChanges(nuevosStr !== inicialesStr);
      }
      return nuevos;
    });
  }

  function renderPreview() {
    const contrato = getContratoActual();
    
    // Función para procesar el HTML y asegurar que los estilos inline se respeten
    const processHTML = (html: string) => {
      if (!html) return html;
      
      // Crear un elemento temporal para procesar el HTML
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = html;
      
      // Buscar todos los elementos con clases de alineación de Quill y convertirlos a estilos inline
      const elementsWithAlign = tempDiv.querySelectorAll('[class*="ql-align"]');
      elementsWithAlign.forEach((el) => {
        const htmlEl = el as HTMLElement;
        if (htmlEl.classList.contains('ql-align-justify')) {
          htmlEl.style.textAlign = 'justify';
          htmlEl.style.setProperty('text-align', 'justify', 'important');
        } else if (htmlEl.classList.contains('ql-align-left')) {
          htmlEl.style.textAlign = 'left';
          htmlEl.style.setProperty('text-align', 'left', 'important');
        } else if (htmlEl.classList.contains('ql-align-right')) {
          htmlEl.style.textAlign = 'right';
          htmlEl.style.setProperty('text-align', 'right', 'important');
        } else if (htmlEl.classList.contains('ql-align-center')) {
          htmlEl.style.textAlign = 'center';
          htmlEl.style.setProperty('text-align', 'center', 'important');
        }
      });
      
      // También asegurar que los elementos con estilos inline de text-align se mantengan
      const elementsWithStyle = tempDiv.querySelectorAll('[style*="text-align"]');
      elementsWithStyle.forEach((el) => {
        const htmlEl = el as HTMLElement;
        const style = htmlEl.getAttribute('style') || '';
        if (style.includes('text-align')) {
          // Extraer el valor de text-align del style
          const match = style.match(/text-align\s*:\s*([^;]+)/i);
          if (match && match[1]) {
            const alignValue = match[1].trim();
            htmlEl.style.setProperty('text-align', alignValue, 'important');
          }
        }
      });
      
      return tempDiv.innerHTML;
    };
    
    // Función para agregar guiones a las líneas en la previsualización
    const addDashedLines = (html: string) => {
      if (!html) return html;
      
      const tempDiv = document.createElement('div');
      tempDiv.style.width = '100%';
      tempDiv.style.maxWidth = '100%';
      tempDiv.innerHTML = html;
      
      // Procesar todos los párrafos y elementos de texto
      const textElements = tempDiv.querySelectorAll('p, div, span');
      
      textElements.forEach((el) => {
        const htmlEl = el as HTMLElement;
        // Solo procesar si tiene contenido de texto y no es un título centrado
        if (htmlEl.textContent && htmlEl.textContent.trim() && htmlEl.tagName !== 'H1') {
          // Agregar clase para aplicar estilos de guiones
          htmlEl.classList.add('line-with-dashes');
          
          // Asegurar que el elemento sea block para que funcione el ::after
          const computedStyle = window.getComputedStyle(htmlEl);
          if (computedStyle.display === 'inline') {
            htmlEl.style.display = 'block';
          }
          
          // Asegurar que el elemento tenga text-align: justify para que los guiones se vean bien
          if (!htmlEl.style.textAlign) {
            htmlEl.style.textAlign = 'justify';
          }
        }
      });
      
      return tempDiv.innerHTML;
    };
    
    return (
      <div ref={previewRef} className="space-y-6 p-6 bg-white border rounded-lg">
        {/* Logo - Alineado a la izquierda, más grande */}
        <div className="flex justify-start mb-4">
          <img
            src={logoImage}
            alt="Logo SERIMSA"
            className="h-20 w-auto"
            onError={(e) => {
              // Si falla, mostrar placeholder
              const target = e.target as HTMLImageElement;
              target.style.display = "none";
              const placeholder = document.createElement("div");
              placeholder.className = "h-20 w-20 bg-primary rounded flex items-center justify-center text-white font-bold text-2xl";
              placeholder.textContent = "S";
              if (target.parentElement) {
                target.parentElement.appendChild(placeholder);
              }
            }}
          />
        </div>

        {/* Parte General (incluye título, detalles del lote y parte del vendedor/comprador) */}
        {contrato.parteGeneral && (
          <div
            className="contrato-preview max-w-none"
            dangerouslySetInnerHTML={{ __html: processHTML(contrato.parteGeneral) }}
          />
        )}

        {/* Cláusulas */}
        {contrato.clausulas.map((clausula) => (
          <div key={clausula.id} className="mb-4">
            <div className="contrato-preview max-w-none">
              <span className="font-bold text-lg inline">{clausula.titulo}</span>
              <span
                className="inline"
                dangerouslySetInnerHTML={{ __html: processHTML(clausula.contenido) }}
              />
            </div>
          </div>
        ))}

        {/* Parte Final */}
        {contrato.parteFinal && (
          <div
            className="contrato-preview max-w-none"
            dangerouslySetInnerHTML={{ __html: processHTML(contrato.parteFinal) }}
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
          <Button 
            onClick={saveContratos} 
            disabled={!isAdmin || saving || !hasChanges}
            title={!isAdmin ? "Solo administradores pueden guardar" : !hasChanges ? "No hay cambios para guardar" : "Guardar cambios"}
          >
            <Save className="mr-2 h-4 w-4" />
            Guardar {hasChanges && "(" + isAdmin + " " + hasChanges + " " + saving + ")"}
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

