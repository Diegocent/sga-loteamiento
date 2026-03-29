import { create } from "zustand";

interface PdfPreviewState {
  open: boolean;
  url: string | null;
  filename: string;
  openPreview: (blob: Blob, filename: string) => void;
  closePreview: () => void;
}

/**
 * Vista previa de PDF en un diálogo modal (misma ventana).
 * Evita window.open / WebviewWindow, que en Tauri suelen fallar o bloquearse.
 */
export const usePdfPreviewStore = create<PdfPreviewState>((set, get) => ({
  open: false,
  url: null,
  filename: "documento.pdf",
  openPreview: (blob, filename) => {
    const prev = get().url;
    if (prev) URL.revokeObjectURL(prev);
    const url = URL.createObjectURL(blob);
    set({ open: true, url, filename });
  },
  closePreview: () => {
    const prev = get().url;
    if (prev) URL.revokeObjectURL(prev);
    set({ open: false, url: null, filename: "documento.pdf" });
  },
}));

/** Para usar desde módulos .ts sin hooks (pdfGenerator, contratos, facturas). */
export function openPdfPreview(blob: Blob, filename: string) {
  usePdfPreviewStore.getState().openPreview(blob, filename);
}
