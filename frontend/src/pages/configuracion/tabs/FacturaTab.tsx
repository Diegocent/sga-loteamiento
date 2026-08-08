
import React, { useState, useEffect, useRef, useCallback } from "react";
import { Rnd } from "react-rnd";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Redo2, Undo2, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  FACTURA_LAYOUT_BLOQUES_INICIALES,
  buildFacturaLayoutPlantillaCompleta,
  FACTURA_LAYOUT_DATOS_PRUEBA,
  FACTURA_CANVAS_W,
  FACTURA_CANVAS_H,
  FACTURA_ANCHO_CM_DEFAULT,
  FACTURA_ALTO_CM_DEFAULT,
  facturaAnchoMmDesdeCm,
  facturaAltoCopiaMmDesdeCm,
  facturaCopiaAltoMm,
  facturaPxToMmX,
  facturaPxToMmY,
  facturaMmToPxX,
  facturaMmToPxY,
  normalizarFacturaGapMm,
  bloqueImprimeEnPdf,
  layoutSinMarcaCondicionLegacy,
  normalizarBloqueFactura,
  type BloqueLayoutFactura,
} from "@/lib/facturaLayoutConstants";

// Tamaño del lienzo (px). La geometría física (mm) se centraliza en facturaLayoutConstants
// para que el diseñador y el PDF coincidan exactamente (1 cm en el diseñador = 1 cm impreso).
const FACTURA_WIDTH = FACTURA_CANVAS_W;
const FACTURA_HEIGHT = FACTURA_CANVAS_H;

/** Unidad de medida del diseñador (lo que el usuario ve y edita). */
type UnidadFactura = "cm" | "mm";

/** Factor para convertir mm → unidad mostrada (cm = mm/10; mm = mm). */
function factorUnidad(unidad: UnidadFactura): number {
  return unidad === "mm" ? 1 : 0.1;
}

function overlap1D(a0: number, a1: number, b0: number, b1: number) {
  return Math.min(a1, b1) - Math.max(a0, b0);
}

const MAX_LAYOUT_HISTORY = 100;

function cloneBlocks(b: BloqueLayoutFactura[]): BloqueLayoutFactura[] {
  return b.map((x) => ({ ...x }));
}

function alignMultiLeft(blocks: BloqueFactura[], ids: Set<string>): BloqueFactura[] {
  const picked = blocks.filter((b) => ids.has(b.id));
  if (picked.length < 2) return blocks;
  const tx = Math.min(...picked.map((b) => b.x));
  return blocks.map((b) => (ids.has(b.id) ? { ...b, x: Math.max(0, Math.min(tx, FACTURA_WIDTH - b.width)) } : b));
}

function alignMultiRight(blocks: BloqueFactura[], ids: Set<string>): BloqueFactura[] {
  const picked = blocks.filter((b) => ids.has(b.id));
  if (picked.length < 2) return blocks;
  const tr = Math.max(...picked.map((b) => b.x + b.width));
  return blocks.map((b) =>
    ids.has(b.id) ? { ...b, x: Math.max(0, Math.min(tr - b.width, FACTURA_WIDTH - b.width)) } : b,
  );
}

function alignMultiTop(blocks: BloqueFactura[], ids: Set<string>): BloqueFactura[] {
  const picked = blocks.filter((b) => ids.has(b.id));
  if (picked.length < 2) return blocks;
  const ty = Math.min(...picked.map((b) => b.y));
  return blocks.map((b) => (ids.has(b.id) ? { ...b, y: Math.max(0, Math.min(ty, FACTURA_HEIGHT - b.height)) } : b));
}

function alignMultiBottom(blocks: BloqueFactura[], ids: Set<string>): BloqueFactura[] {
  const picked = blocks.filter((b) => ids.has(b.id));
  if (picked.length < 2) return blocks;
  const tb = Math.max(...picked.map((b) => b.y + b.height));
  return blocks.map((b) =>
    ids.has(b.id) ? { ...b, y: Math.max(0, Math.min(tb - b.height, FACTURA_HEIGHT - b.height)) } : b,
  );
}

function alignMultiCenterH(blocks: BloqueFactura[], ids: Set<string>): BloqueFactura[] {
  const picked = blocks.filter((b) => ids.has(b.id));
  if (picked.length < 2) return blocks;
  const acx = picked.reduce((s, b) => s + b.x + b.width / 2, 0) / picked.length;
  return blocks.map((b) => {
    if (!ids.has(b.id)) return b;
    const nx = Math.round(acx - b.width / 2);
    return { ...b, x: Math.max(0, Math.min(nx, FACTURA_WIDTH - b.width)) };
  });
}

function alignMultiCenterV(blocks: BloqueFactura[], ids: Set<string>): BloqueFactura[] {
  const picked = blocks.filter((b) => ids.has(b.id));
  if (picked.length < 2) return blocks;
  const acy = picked.reduce((s, b) => s + b.y + b.height / 2, 0) / picked.length;
  return blocks.map((b) => {
    if (!ids.has(b.id)) return b;
    const ny = Math.round(acy - b.height / 2);
    return { ...b, y: Math.max(0, Math.min(ny, FACTURA_HEIGHT - b.height)) };
  });
}

/** Centra en X en el hueco entre vecinos que comparten franja vertical (borde derecho del de la izquierda ↔ borde izquierdo del de la derecha). */
function centerXBetweenNeighbors(s: BloqueLayoutFactura, others: BloqueLayoutFactura[]) {
  let leftLimit = 0;
  let hasLeft = false;
  let rightLimit = FACTURA_WIDTH;
  let hasRight = false;
  for (const b of others) {
    if (b.id === s.id) continue;
    const oy = overlap1D(s.y, s.y + s.height, b.y, b.y + b.height);
    if (oy <= 0) continue;
    if (b.x + b.width <= s.x) {
      const edge = b.x + b.width;
      if (!hasLeft || edge > leftLimit) {
        leftLimit = edge;
        hasLeft = true;
      }
    }
    if (b.x >= s.x + s.width) {
      const edge = b.x;
      if (!hasRight || edge < rightLimit) {
        rightLimit = edge;
        hasRight = true;
      }
    }
  }
  if (!hasLeft) leftLimit = 0;
  if (!hasRight) rightLimit = FACTURA_WIDTH;
  const mid = (leftLimit + rightLimit) / 2;
  let x = Math.round(mid - s.width / 2);
  x = Math.max(0, Math.min(x, FACTURA_WIDTH - s.width));
  return x;
}

/** Centra en Y en el hueco entre vecinos que comparten franja horizontal (borde inferior del de arriba ↔ borde superior del de abajo). */
function centerYBetweenNeighbors(s: BloqueLayoutFactura, others: BloqueLayoutFactura[]) {
  let topLimit = 0;
  let hasTop = false;
  let bottomLimit = FACTURA_HEIGHT;
  let hasBottom = false;
  for (const b of others) {
    if (b.id === s.id) continue;
    const ox = overlap1D(s.x, s.x + s.width, b.x, b.x + b.width);
    if (ox <= 0) continue;
    if (b.y + b.height <= s.y) {
      const edge = b.y + b.height;
      if (!hasTop || edge > topLimit) {
        topLimit = edge;
        hasTop = true;
      }
    }
    if (b.y >= s.y + s.height) {
      const edge = b.y;
      if (!hasBottom || edge < bottomLimit) {
        bottomLimit = edge;
        hasBottom = true;
      }
    }
  }
  if (!hasTop) topLimit = 0;
  if (!hasBottom) bottomLimit = FACTURA_HEIGHT;
  const mid = (topLimit + bottomLimit) / 2;
  let y = Math.round(mid - s.height / 2);
  y = Math.max(0, Math.min(y, FACTURA_HEIGHT - s.height));
  return y;
}

type BloqueFactura = BloqueLayoutFactura;

function layoutsEqual(a: BloqueFactura[], b: BloqueFactura[]) {
  if (a.length !== b.length) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

export type FacturaGuardarPayload = {
  layout: BloqueFactura[];
  separacionDuplicadoCm: number;
  anchoCm: number;
  altoCm: number;
};

type FacturaTabProps = {
  layout?: BloqueFactura[];
  onLayoutChange?: (layout: BloqueFactura[]) => void;
  onGuardarLayout?: (payload: FacturaGuardarPayload) => Promise<void>;
  loading?: boolean;
  separacionDuplicadoCm?: number;
  onSeparacionDuplicadoCmChange?: (cm: number) => void;
  anchoCm?: number;
  altoCm?: number;
  onAnchoCmChange?: (cm: number) => void;
  onAltoCmChange?: (cm: number) => void;
};

export function FacturaTab({
  layout,
  onLayoutChange,
  onGuardarLayout,
  loading,
  separacionDuplicadoCm = 0,
  onSeparacionDuplicadoCmChange,
  anchoCm = FACTURA_ANCHO_CM_DEFAULT,
  altoCm = FACTURA_ALTO_CM_DEFAULT,
  onAnchoCmChange,
  onAltoCmChange,
}: FacturaTabProps) {
  const [bloques, setBloques] = useState<BloqueFactura[]>(() =>
    layout && layout.length > 0
      ? layoutSinMarcaCondicionLegacy(
          layout.map((b) => normalizarBloqueFactura(b as BloqueLayoutFactura)),
        )
      : FACTURA_LAYOUT_BLOQUES_INICIALES.map((b) => normalizarBloqueFactura({ ...b })),
  );
  /** Orden de selección: el último es el “foco” para propiedades; Shift+clic agrega o quita. */
  const [selectedOrder, setSelectedOrder] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState<{ type: "success" | "error" | null; message: string }>({ type: null, message: "" });
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<"completo" | "pdf">("completo");
  const [backgroundImage, setBackgroundImage] = useState<string | null>(null);
  const [past, setPast] = useState<BloqueFactura[][]>([]);
  const [future, setFuture] = useState<BloqueFactura[][]>([]);
  const [unidad, setUnidad] = useState<UnidadFactura>("cm");

  const bloquesRef = useRef(bloques);
  bloquesRef.current = bloques;

  // Geometría física actual: el alto de cada copia depende del espacio entre copias (gap).
  const anchoMm = facturaAnchoMmDesdeCm(Number(anchoCm));
  const copiaAltoMm = facturaAltoCopiaMmDesdeCm(Number(altoCm));
  const gapMm = normalizarFacturaGapMm((Number(separacionDuplicadoCm) || 0) * 10);
  const uf = factorUnidad(unidad);
  const unidadLabel = unidad === "mm" ? "mm" : "cm";
  const anchoCmMostrado = anchoMm / 10;
  const altoCopiaCm = copiaAltoMm / 10;
  const pxToUnitW = (px: number) => facturaPxToMmX(px, anchoMm) * uf;
  const pxToUnitH = (px: number) => facturaPxToMmY(px, copiaAltoMm) * uf;
  const unitToPxW = (val: number) => facturaMmToPxX(val / uf, anchoMm);
  const unitToPxH = (val: number) => facturaMmToPxY(val / uf, copiaAltoMm);
  const pasoUnidad = unidad === "mm" ? 0.1 : 0.01;

  const recordAndApply = useCallback(
    (next: BloqueFactura[]) => {
      setPast((p) => [...p.slice(-(MAX_LAYOUT_HISTORY - 1)), cloneBlocks(bloquesRef.current)]);
      setFuture([]);
      setBloques(next);
      onLayoutChange?.(next);
    },
    [onLayoutChange],
  );

  const undo = useCallback(() => {
    const p = past;
    if (p.length === 0) return;
    const current = cloneBlocks(bloquesRef.current);
    const restore = p[p.length - 1];
    setPast(p.slice(0, -1));
    setFuture((f) => [current, ...f]);
    setBloques(restore);
    onLayoutChange?.(restore);
  }, [past, onLayoutChange]);

  const redo = useCallback(() => {
    const f = future;
    if (f.length === 0) return;
    const current = cloneBlocks(bloquesRef.current);
    const restore = f[0];
    setFuture(f.slice(1));
    setPast((p) => [...p.slice(-(MAX_LAYOUT_HISTORY - 1)), current]);
    setBloques(restore);
    onLayoutChange?.(restore);
  }, [future, onLayoutChange]);

  useEffect(() => {
    if (!layout || !Array.isArray(layout) || layout.length === 0) return;
    const next = layoutSinMarcaCondicionLegacy(
      layout.map((b) => normalizarBloqueFactura(b as BloqueLayoutFactura)),
    );
    if (layoutsEqual(next, bloquesRef.current)) return;
    setBloques(next);
    setPast([]);
    setFuture([]);
  }, [layout]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest?.("input, textarea, select, [contenteditable='true']")) return;

      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if (key === "y" || (key === "z" && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // Actualizar posición/tamaño
  const onBlockChange = (i: number, data: Partial<BloqueFactura>) => {
    const nuevos = bloques.map((b, idx) => (idx === i ? { ...b, ...data } : b));
    recordAndApply(nuevos);
  };

  // Cambiar estilo
  const onStyleChange = (i: number, style: Partial<BloqueFactura>) => {
    onBlockChange(i, style);
  };

  const replaceBloques = (next: BloqueFactura[]) => {
    recordAndApply(next);
  };

  const selectedIds = React.useMemo(() => new Set(selectedOrder), [selectedOrder]);
  const primaryId = selectedOrder.length > 0 ? selectedOrder[selectedOrder.length - 1] : null;

  const handleSelectBlock = (id: string, shiftKey: boolean) => {
    if (shiftKey) {
      setSelectedOrder((prev) => {
        if (prev.includes(id)) {
          return prev.filter((x) => x !== id);
        }
        return [...prev, id];
      });
    } else {
      setSelectedOrder([id]);
    }
  };

  // Guardar layout real
  const guardar = async () => {
    if (!onGuardarLayout) return;
    setSaving(true);
    setNotification({ type: null, message: "" });
    const cmRaw = Number(separacionDuplicadoCm);
    const separacionCm = Number.isFinite(cmRaw) ? Math.min(20, Math.max(0, cmRaw)) : 0;
    const ancho = Number.isFinite(Number(anchoCm)) ? Math.min(50, Math.max(8, Number(anchoCm))) : FACTURA_ANCHO_CM_DEFAULT;
    const alto = Number.isFinite(Number(altoCm)) ? Math.min(40, Math.max(5, Number(altoCm))) : FACTURA_ALTO_CM_DEFAULT;
    try {
      await onGuardarLayout({
        layout: bloques,
        separacionDuplicadoCm: separacionCm,
        anchoCm: ancho,
        altoCm: alto,
      });
      setNotification({ type: null, message: "" });
    } catch (e) {
      setNotification({ type: "error", message: "Error al guardar el diseño" });
    } finally {
      setSaving(false);
    }
  };

  const selectedIndex = primaryId != null ? bloques.findIndex((b) => b.id === primaryId) : -1;
  const selectedBlock = selectedIndex >= 0 ? bloques[selectedIndex] : null;
  const guiasAlineacion = React.useMemo(() => {
    if (!selectedBlock) return { x: null as number | null, y: null as number | null };
    const cX = selectedBlock.x + selectedBlock.width / 2;
    const cY = selectedBlock.y + selectedBlock.height / 2;
    let x: number | null = Math.abs(cX - FACTURA_WIDTH / 2) <= 4 ? FACTURA_WIDTH / 2 : null;
    let y: number | null = Math.abs(cY - FACTURA_HEIGHT / 2) <= 4 ? FACTURA_HEIGHT / 2 : null;
    for (const b of bloques) {
      if (b.id === selectedBlock.id) continue;
      const oX = b.x + b.width / 2;
      const oY = b.y + b.height / 2;
      if (x == null && Math.abs(cX - oX) <= 4) x = oX;
      if (y == null && Math.abs(cY - oY) <= 4) y = oY;
      if (x != null && y != null) break;
    }
    return { x, y };
  }, [bloques, selectedBlock]);

  const renderInvoicePreviewLayer = (modo: "completo" | "pdf", capaKey: string) => (
    <div
      style={{
        width: FACTURA_WIDTH,
        height: FACTURA_HEIGHT,
        border: "2px dashed #94a3b8",
        position: "relative",
        background: modo === "completo" ? "#f8f8f8" : "#f1f5f9",
        overflow: "hidden",
      }}
    >
      {bloques.map((bloque) => {
        const imprime = bloqueImprimeEnPdf(bloque);
        return (
          <div
            key={`${bloque.id}-${capaKey}`}
            style={{
              position: "absolute",
              left: bloque.x,
              top: bloque.y,
              width: bloque.width,
              height: bloque.height,
              fontSize: bloque.fontSize,
              fontWeight: bloque.fontWeight,
              color: modo === "pdf" && !imprime ? "#94a3b8" : "#222",
              paddingLeft: 6,
              paddingTop: 4,
              whiteSpace: "pre-line",
              overflow: "hidden",
            }}
          >
            {modo === "pdf" && !imprime
              ? "·"
              : FACTURA_LAYOUT_DATOS_PRUEBA[bloque.id] != null
                ? String(FACTURA_LAYOUT_DATOS_PRUEBA[bloque.id])
                : bloque.label}
          </div>
        );
      })}
    </div>
  );

  const renderPreview = (modo: "completo" | "pdf") => {
    if (modo === "completo") {
      return renderInvoicePreviewLayer(modo, "unico");
    }
    const cmRaw = Number(separacionDuplicadoCm);
    const cmSep = Number.isFinite(cmRaw) ? Math.min(20, Math.max(0, cmRaw)) : 0;
    const gapPx = Math.round(facturaMmToPxY(cmSep * 10, copiaAltoMm));
    return (
      <div className="flex flex-col items-start">
        {renderInvoicePreviewLayer(modo, "original")}
        <div
          className="flex w-full shrink-0 flex-col justify-center border-y border-dashed border-slate-300 bg-slate-100 px-2 text-center text-[11px] leading-tight text-muted-foreground"
          style={{
            height: gapPx > 0 ? gapPx : 32,
            boxSizing: "border-box",
          }}
        >
          {cmSep > 0 ? (
            <span>Espacio entre copias · {cmSep} cm</span>
          ) : (
            <span>Sin espacio extra (definí cm en «Copia duplicada»)</span>
          )}
        </div>
        <p className="mt-1 mb-0 text-[11px] font-medium text-muted-foreground">Copia duplicada</p>
        {renderInvoicePreviewLayer(modo, "duplicado")}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => { setPreviewMode("completo"); setPreviewOpen(true); }}>
          Previsualización
        </Button>
        <Button type="button" variant="outline" onClick={() => { setPreviewMode("pdf"); setPreviewOpen(true); }}>
          Ejemplo de impresión
        </Button>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => setBackgroundImage(String(reader.result || ""));
            reader.readAsDataURL(file);
          }}
        />
        {backgroundImage ? (
          <Button type="button" variant="ghost" onClick={() => setBackgroundImage(null)}>
            Quitar fondo
          </Button>
        ) : null}
      </div>
    <div className="flex flex-col items-center xl:flex-row xl:items-start xl:justify-center gap-8">
      <div>
        <div className="mb-4 flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button onClick={guardar} disabled={saving || loading}>
              Guardar diseño
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={past.length === 0}
              onClick={undo}
              title="Deshacer (Ctrl+Z)"
            >
              <Undo2 className="mr-1 h-4 w-4" />
              Deshacer
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={future.length === 0}
              onClick={redo}
              title="Rehacer (Ctrl+Y o Ctrl+Mayús+Z)"
            >
              <Redo2 className="mr-1 h-4 w-4" />
              Rehacer
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={() => {
                const copia = buildFacturaLayoutPlantillaCompleta(anchoMm, copiaAltoMm).map((b) =>
                  normalizarBloqueFactura({ ...b }),
                );
                recordAndApply(copia);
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
            backgroundColor: "#fff",
            backgroundImage: `${
              backgroundImage ? `url(${backgroundImage}), ` : ""
            }repeating-linear-gradient(0deg, rgba(15,23,42,0.08) 0, rgba(15,23,42,0.08) 1px, transparent 1px, transparent 20px), repeating-linear-gradient(90deg, rgba(15,23,42,0.08) 0, rgba(15,23,42,0.08) 1px, transparent 1px, transparent 20px)`,
            backgroundSize: backgroundImage ? "100% 100%, auto, auto" : "auto, auto",
            backgroundRepeat: "no-repeat, repeat, repeat",
          }}
        >
          {selectedBlock ? (
            <>
              {guiasAlineacion.x != null ? (
                <div style={{ position: "absolute", left: guiasAlineacion.x, top: 0, bottom: 0, borderLeft: "1px solid rgba(239,68,68,0.55)", pointerEvents: "none" }} />
              ) : null}
              {guiasAlineacion.y != null ? (
                <div style={{ position: "absolute", top: guiasAlineacion.y, left: 0, right: 0, borderTop: "1px solid rgba(239,68,68,0.55)", pointerEvents: "none" }} />
              ) : null}
            </>
          ) : null}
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
                  selectedIds.has(bloque.id)
                    ? "2px solid #007bff"
                    : imprime
                      ? "1px dashed #aaa"
                      : "2px dashed #ca8a04",
                background: imprime ? "#f9f9f9" : "#fffbeb",
                zIndex: primaryId === bloque.id ? 3 : selectedIds.has(bloque.id) ? 2 : 1,
                fontSize: bloque.fontSize,
                fontWeight: bloque.fontWeight,
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "center",
                paddingTop: 4,
                cursor: "move",
              }}
              onClick={(e: React.MouseEvent) => {
                e.stopPropagation();
                handleSelectBlock(bloque.id, e.shiftKey);
              }}
            >
              <span style={{ textAlign: "center", lineHeight: 1.15 }}>
                {bloque.label}
                {!imprime ? (
                  <span style={{ display: "block", fontSize: 9, color: "#a16207", marginTop: 2 }}>
                    solo guía
                  </span>
                ) : null}
              </span>
            </Rnd>
          );
          })}
        </div>
        </div>
      </div>
      <div className="w-full max-w-sm rounded-md border p-3">
        <div className="mb-4 space-y-3 border-b pb-4">
          <div className="font-semibold">Tamaño de cada copia</div>
          <p className="text-xs text-muted-foreground">
            Ancho y alto de cada factura (original y duplicado). Por defecto 21,2 × 15 cm. Se guarda al pulsar{" "}
            <span className="font-medium text-foreground">Guardar diseño</span>.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="factura-ancho-cm" className="block text-xs font-medium text-muted-foreground">
                Ancho (cm)
              </label>
              <Input
                id="factura-ancho-cm"
                type="number"
                min={8}
                max={50}
                step={0.1}
                value={Number.isFinite(Number(anchoCm)) ? Number(anchoCm) : FACTURA_ANCHO_CM_DEFAULT}
                onChange={(e) => {
                  const n = parseFloat(e.target.value);
                  const v = Number.isFinite(n) ? Math.min(50, Math.max(8, n)) : FACTURA_ANCHO_CM_DEFAULT;
                  onAnchoCmChange?.(v);
                }}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="factura-alto-cm" className="block text-xs font-medium text-muted-foreground">
                Alto (cm)
              </label>
              <Input
                id="factura-alto-cm"
                type="number"
                min={5}
                max={40}
                step={0.1}
                value={Number.isFinite(Number(altoCm)) ? Number(altoCm) : FACTURA_ALTO_CM_DEFAULT}
                onChange={(e) => {
                  const n = parseFloat(e.target.value);
                  const v = Number.isFinite(n) ? Math.min(40, Math.max(5, n)) : FACTURA_ALTO_CM_DEFAULT;
                  onAltoCmChange?.(v);
                }}
              />
            </div>
          </div>
        </div>
        {onSeparacionDuplicadoCmChange != null ? (
          <div className="mb-4 space-y-2 border-b pb-4">
            <div className="font-semibold">Copia duplicada (misma hoja)</div>
            <p className="text-xs text-muted-foreground">
              Separación vertical entre la primera copia y la segunda en el PDF de factura.
            </p>
            <label htmlFor="sep-duplicado-factura" className="block text-xs font-medium text-muted-foreground">
              Separación (cm)
            </label>
            <Input
              id="sep-duplicado-factura"
              type="number"
              min={0}
              max={20}
              step={0.1}
              value={Number.isFinite(separacionDuplicadoCm) ? separacionDuplicadoCm : 0}
              onChange={(e) => {
                const n = parseFloat(e.target.value);
                const v = Number.isFinite(n) ? Math.min(20, Math.max(0, n)) : 0;
                onSeparacionDuplicadoCmChange(v);
              }}
            />
            <p className="text-[11px] text-muted-foreground">Previsualizá el resultado en «Ejemplo de impresión».</p>
          </div>
        ) : null}
        <div className="mb-2 font-semibold">Propiedades del bloque</div>
        {selectedOrder.length > 1 ? (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-muted-foreground">
              {selectedOrder.length} bloques seleccionados. Use <kbd className="rounded border px-1">Shift</kbd>{" "}
              + clic para agregar o quitar. El último clic es el bloque activo (borde más alto).
            </p>
            <p className="text-xs font-medium text-muted-foreground">Alinear selección</p>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => replaceBloques(alignMultiLeft(bloques, selectedIds))}>
                Izquierda
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => replaceBloques(alignMultiRight(bloques, selectedIds))}>
                Derecha
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => replaceBloques(alignMultiCenterH(bloques, selectedIds))}>
                Centro H
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => replaceBloques(alignMultiTop(bloques, selectedIds))}>
                Arriba
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => replaceBloques(alignMultiBottom(bloques, selectedIds))}>
                Abajo
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => replaceBloques(alignMultiCenterV(bloques, selectedIds))}>
                Centro V
              </Button>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" className="flex-1" disabled={past.length === 0} onClick={undo} title="Ctrl+Z">
                <Undo2 className="mr-1 h-4 w-4" />
                Deshacer
              </Button>
              <Button type="button" variant="outline" size="sm" className="flex-1" disabled={future.length === 0} onClick={redo} title="Ctrl+Y">
                <Redo2 className="mr-1 h-4 w-4" />
                Rehacer
              </Button>
            </div>
          </div>
        ) : selectedBlock ? (
          <div className="space-y-2 text-sm">
            <div className="font-medium">{selectedBlock.label}</div>
            <p className="text-xs text-muted-foreground">
              Lienzo: {anchoCmMostrado.toFixed(1)}×{altoCopiaCm.toFixed(1)} cm por copia ({FACTURA_WIDTH}×{FACTURA_HEIGHT} px).{" "}
              <kbd className="rounded border px-1">Shift</kbd>+clic: selección múltiple para alinear.
            </p>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">Unidad:</span>
              <div className="inline-flex overflow-hidden rounded border">
                <button
                  type="button"
                  className={`px-2 py-0.5 text-xs ${unidad === "cm" ? "bg-primary text-primary-foreground" : "bg-background"}`}
                  onClick={() => setUnidad("cm")}
                >
                  cm
                </button>
                <button
                  type="button"
                  className={`px-2 py-0.5 text-xs ${unidad === "mm" ? "bg-primary text-primary-foreground" : "bg-background"}`}
                  onClick={() => setUnidad("mm")}
                >
                  mm
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="col-span-2 block text-xs font-medium text-muted-foreground">Posición ({unidadLabel})</label>
              <label className="block">
                X
                <input
                  type="number"
                  step={pasoUnidad}
                  min={0}
                  max={pxToUnitW(Math.max(0, FACTURA_WIDTH - selectedBlock.width))}
                  value={Number(pxToUnitW(selectedBlock.x).toFixed(2))}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (Number.isNaN(val)) return;
                    // Sin redondear a px entero: a esta escala 1px ≈ 0,27mm, y redondear acá
                    // desviaba el valor cargado en cm/mm hasta medio milímetro del real.
                    const x = unitToPxW(val);
                    onStyleChange(selectedIndex, {
                      x: Math.max(0, Math.min(x, FACTURA_WIDTH - selectedBlock.width)),
                    });
                  }}
                  className="mt-0.5 w-full rounded border px-2 py-1"
                />
              </label>
              <label className="block">
                Y
                <input
                  type="number"
                  step={pasoUnidad}
                  min={0}
                  max={pxToUnitH(Math.max(0, FACTURA_HEIGHT - selectedBlock.height))}
                  value={Number(pxToUnitH(selectedBlock.y).toFixed(2))}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (Number.isNaN(val)) return;
                    const y = unitToPxH(val);
                    onStyleChange(selectedIndex, {
                      y: Math.max(0, Math.min(y, FACTURA_HEIGHT - selectedBlock.height)),
                    });
                  }}
                  className="mt-0.5 w-full rounded border px-2 py-1"
                />
              </label>
              <label className="col-span-2 block text-xs font-medium text-muted-foreground">Tamaño ({unidadLabel})</label>
              <label className="block">
                Ancho
                <input
                  type="number"
                  step={pasoUnidad}
                  min={Number(pxToUnitW(28).toFixed(2))}
                  max={Number(pxToUnitW(Math.max(0, FACTURA_WIDTH - selectedBlock.x)).toFixed(2))}
                  value={Number(pxToUnitW(selectedBlock.width).toFixed(2))}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (Number.isNaN(val)) return;
                    const w = unitToPxW(val);
                    onStyleChange(selectedIndex, {
                      width: Math.max(28, Math.min(w, FACTURA_WIDTH - selectedBlock.x)),
                    });
                  }}
                  className="mt-0.5 w-full rounded border px-2 py-1"
                />
              </label>
              <label className="block">
                Alto
                <input
                  type="number"
                  step={pasoUnidad}
                  min={Number(pxToUnitH(22).toFixed(2))}
                  max={Number(pxToUnitH(Math.max(0, FACTURA_HEIGHT - selectedBlock.y)).toFixed(2))}
                  value={Number(pxToUnitH(selectedBlock.height).toFixed(2))}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (Number.isNaN(val)) return;
                    const h = unitToPxH(val);
                    onStyleChange(selectedIndex, {
                      height: Math.max(22, Math.min(h, FACTURA_HEIGHT - selectedBlock.y)),
                    });
                  }}
                  className="mt-0.5 w-full rounded border px-2 py-1"
                />
              </label>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <p className="text-[11px] leading-snug text-muted-foreground">
                “Centrar en horizontal” coloca el centro en el hueco entre el vecino izquierdo y derecho (misma franja
                en Y). Use Deshacer si no era lo esperado.
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => {
                  const nx = centerXBetweenNeighbors(selectedBlock, bloques);
                  onStyleChange(selectedIndex, { x: nx });
                }}
              >
                Centrar en horizontal
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => {
                  const ny = centerYBetweenNeighbors(selectedBlock, bloques);
                  onStyleChange(selectedIndex, { y: ny });
                }}
              >
                Centrar en vertical
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  disabled={past.length === 0}
                  onClick={undo}
                  title="Ctrl+Z"
                >
                  <Undo2 className="mr-1 h-4 w-4" />
                  Deshacer
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  disabled={future.length === 0}
                  onClick={redo}
                  title="Ctrl+Y"
                >
                  <Redo2 className="mr-1 h-4 w-4" />
                  Rehacer
                </Button>
              </div>
            </div>
            <label className="block">
              Tamaño texto:
              <input
                type="number"
                min={6}
                max={32}
                value={selectedBlock.fontSize}
                onChange={(e) => onStyleChange(selectedIndex, { fontSize: Number(e.target.value) })}
                className="ml-2 w-20 rounded border px-2 py-1"
              />
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedBlock.fontWeight === "bold"}
                onChange={(e) => onStyleChange(selectedIndex, { fontWeight: e.target.checked ? "bold" : "normal" })}
              />
              Negrita
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={bloqueImprimeEnPdf(selectedBlock)}
                onChange={(e) => onStyleChange(selectedIndex, { imprimirEnPdf: e.target.checked })}
              />
              Imprimir en PDF
            </label>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">
            Seleccione un bloque para editar su configuración. <kbd className="rounded border px-1">Shift</kbd>+clic
            para varios y alinear.
          </div>
        )}
      </div>
    </div>
    <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
      <DialogContent className="max-h-[90vh] max-w-[900px] overflow-auto">
        <DialogHeader>
          <DialogTitle>{previewMode === "completo" ? "Previsualización" : "Ejemplo de impresión"}</DialogTitle>
        </DialogHeader>
        {renderPreview(previewMode)}
      </DialogContent>
    </Dialog>
    </div>
  );
}
