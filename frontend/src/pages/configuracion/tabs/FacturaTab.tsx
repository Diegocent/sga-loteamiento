
import React, { useState, useEffect } from "react";
import { Rnd } from "react-rnd";
import { Button } from "@/components/ui/button";
import { Check, X } from "lucide-react";
import {
  FACTURA_LAYOUT_BLOQUES_INICIALES,
  FACTURA_LAYOUT_CAMPOS,
  FACTURA_LAYOUT_DATOS_PRUEBA,
  bloqueImprimeEnPdf,
  normalizarBloqueFactura,
  type BloqueLayoutFactura,
} from "@/lib/facturaLayoutConstants";

// Tamaño máximo de la factura (en px)
const FACTURA_WIDTH = 800;
const FACTURA_HEIGHT = 600;

type BloqueFactura = BloqueLayoutFactura;

type FacturaTabProps = {
  layout?: BloqueFactura[];
  onLayoutChange?: (layout: BloqueFactura[]) => void;
  onGuardarLayout?: (layout: BloqueFactura[]) => Promise<void>;
  loading?: boolean;
};

export function FacturaTab({ layout, onLayoutChange, onGuardarLayout, loading }: FacturaTabProps) {
  const [bloques, setBloques] = useState<BloqueFactura[]>(() =>
    layout && layout.length > 0
      ? layout.map((b) => normalizarBloqueFactura(b as BloqueLayoutFactura))
      : FACTURA_LAYOUT_BLOQUES_INICIALES.map((b) => normalizarBloqueFactura({ ...b })),
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState<{ type: "success" | "error" | null; message: string }>({ type: null, message: "" });

  useEffect(() => {
    if (layout && layout.length > 0) {
      setBloques(layout.map((b) => normalizarBloqueFactura(b as BloqueLayoutFactura)));
    }
  }, [layout]);

  // Actualizar posición/tamaño
  const onBlockChange = (i: number, data: Partial<BloqueFactura>) => {
    const nuevos = bloques.map((b, idx) =>
      idx === i ? { ...b, ...data } : b
    );
    setBloques(nuevos);
    onLayoutChange?.(nuevos);
  };

  // Cambiar estilo
  const onStyleChange = (i: number, style: Partial<BloqueFactura>) => {
    onBlockChange(i, style);
  };

  // Guardar layout real
  const guardar = async () => {
    if (!onGuardarLayout) return;
    setSaving(true);
    setNotification({ type: null, message: "" });
    try {
      await onGuardarLayout(bloques);
      setNotification({ type: "success", message: "¡Diseño guardado correctamente!" });
    } catch (e) {
      setNotification({ type: "error", message: "Error al guardar el diseño" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row gap-8">
      <div>
        <div className="mb-4 flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button onClick={guardar} disabled={saving || loading}>
              Guardar diseño
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={() => {
                const copia = FACTURA_LAYOUT_BLOQUES_INICIALES.map((b) =>
                  normalizarBloqueFactura({ ...b }),
                );
                setBloques(copia);
                onLayoutChange?.(copia);
              }}
            >
              Cargar plantilla completa
            </Button>
          </div>
        </div>
        {notification.type && (
          <div className={`mb-2 flex items-center gap-2 ${notification.type === "success" ? "text-green-700" : "text-red-700"}`}>
            {notification.type === "success" ? <Check size={18} /> : <X size={18} />}
            <span>{notification.message}</span>
          </div>
        )}
        <div style={{ paddingBottom: 88 }}>
        <div
          style={{
            width: FACTURA_WIDTH,
            height: FACTURA_HEIGHT,
            border: "2px solid #888",
            position: "relative",
            background: "#fff",
          }}
        >
          {bloques.map((bloque, i) => {
            const imprime = bloqueImprimeEnPdf(bloque);
            return (
            <Rnd
              key={bloque.id}
              size={{ width: bloque.width, height: bloque.height }}
              position={{ x: bloque.x, y: bloque.y }}
              bounds="parent"
              minWidth={28}
              minHeight={22}
              maxWidth={FACTURA_WIDTH}
              maxHeight={FACTURA_HEIGHT}
              onDragStop={(_, d) =>
                onBlockChange(i, { x: d.x, y: d.y })
              }
              onResizeStop={(_, __, ref, delta, pos) =>
                onBlockChange(i, {
                  width: parseInt(ref.style.width),
                  height: parseInt(ref.style.height),
                  x: pos.x,
                  y: pos.y,
                })
              }
              style={{
                border:
                  selected === bloque.id
                    ? "2px solid #007bff"
                    : imprime
                      ? "1px dashed #aaa"
                      : "2px dashed #ca8a04",
                background: imprime ? "#f9f9f9" : "#fffbeb",
                zIndex: selected === bloque.id ? 2 : 1,
                fontSize: bloque.fontSize,
                fontWeight: bloque.fontWeight,
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "center",
                paddingTop: 4,
                cursor: "move",
              }}
              onClick={() => setSelected(bloque.id)}
            >
              <span style={{ textAlign: "center", lineHeight: 1.15 }}>
                {bloque.label}
                {!imprime ? (
                  <span style={{ display: "block", fontSize: 9, color: "#a16207", marginTop: 2 }}>
                    solo guía
                  </span>
                ) : null}
              </span>
              {selected === bloque.id && (
                <div
                  style={{
                    position: "absolute",
                    bottom: -76,
                    left: 0,
                    background: "#fff",
                    border: "1px solid #ccc",
                    padding: 6,
                    zIndex: 10,
                    width: "100%",
                    boxSizing: "border-box",
                  }}
                  onClick={e => e.stopPropagation()}
                >
                  <label style={{ fontSize: 12, display: "block", marginBottom: 6 }}>
                    Tamaño texto:
                    <input
                      type="number"
                      min={10}
                      max={32}
                      value={bloque.fontSize}
                      onChange={e =>
                        onStyleChange(i, { fontSize: Number(e.target.value) })
                      }
                      style={{ width: 50, marginLeft: 4 }}
                    />
                  </label>
                  <label style={{ fontSize: 12, display: "block", marginBottom: 6 }}>
                    <input
                      type="checkbox"
                      checked={bloque.fontWeight === "bold"}
                      onChange={e =>
                        onStyleChange(i, {
                          fontWeight: e.target.checked ? "bold" : "normal",
                        })
                      }
                    />
                    <span style={{ marginLeft: 2 }}>Negrita</span>
                  </label>
                  <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={imprime}
                      onChange={(e) =>
                        onStyleChange(i, { imprimirEnPdf: e.target.checked })
                      }
                    />
                    <span>Imprimir en PDF</span>
                  </label>
                </div>
              )}
            </Rnd>
          );
          })}
        </div>
        </div>
      </div>
      {/* Previsualización */}
      <div className="space-y-6">
        <div>
          <div className="mb-2 font-semibold">Previsualización (diseño completo)</div>
          <div
            style={{
              width: FACTURA_WIDTH,
              height: FACTURA_HEIGHT,
              border: "2px dashed #bbb",
              position: "relative",
              background: "#f8f8f8",
              overflow: "hidden",
            }}
          >
            {bloques.map((bloque) => (
              <div
                key={bloque.id}
                style={{
                  position: "absolute",
                  left: bloque.x,
                  top: bloque.y,
                  width: bloque.width,
                  height: bloque.height,
                  fontSize: bloque.fontSize,
                  fontWeight: bloque.fontWeight,
                  background: "none",
                  color: "#222",
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "flex-start",
                  paddingLeft: 6,
                  paddingTop: 4,
                  pointerEvents: "none",
                  whiteSpace: "pre-line",
                  overflow: "hidden",
                }}
              >
                {FACTURA_LAYOUT_DATOS_PRUEBA[bloque.id] != null
                  ? String(FACTURA_LAYOUT_DATOS_PRUEBA[bloque.id])
                  : bloque.label}
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-2 font-semibold text-sm">Simulación PDF (solo bloques con “Imprimir en PDF”)</div>
          <div
            style={{
              width: FACTURA_WIDTH,
              height: FACTURA_HEIGHT,
              border: "2px dashed #94a3b8",
              position: "relative",
              background: "#f1f5f9",
              overflow: "hidden",
            }}
          >
            {bloques.map((bloque) => {
              const imprime = bloqueImprimeEnPdf(bloque);
              return (
                <div
                  key={bloque.id}
                  style={{
                    position: "absolute",
                    left: bloque.x,
                    top: bloque.y,
                    width: bloque.width,
                    height: bloque.height,
                    fontSize: bloque.fontSize,
                    fontWeight: bloque.fontWeight,
                    background: imprime ? "transparent" : "rgba(148, 163, 184, 0.12)",
                    color: imprime ? "#222" : "#94a3b8",
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "flex-start",
                    paddingLeft: 6,
                    paddingTop: 4,
                    pointerEvents: "none",
                    whiteSpace: "pre-line",
                    overflow: "hidden",
                    boxSizing: "border-box",
                  }}
                >
                  {imprime
                    ? FACTURA_LAYOUT_DATOS_PRUEBA[bloque.id] != null
                      ? String(FACTURA_LAYOUT_DATOS_PRUEBA[bloque.id])
                      : bloque.label
                    : "·"}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
