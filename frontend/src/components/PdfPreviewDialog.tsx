import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { usePdfPreviewStore } from "@/store/pdfPreviewStore";

/**
 * Diálogo global: previsualización de PDF con iframe.
 * Imprimir / descargar: barra del visor PDF integrado.
 * Debe montarse una vez en App (dentro del router).
 */
export function PdfPreviewDialog() {
  const open = usePdfPreviewStore((s) => s.open);
  const url = usePdfPreviewStore((s) => s.url);
  const filename = usePdfPreviewStore((s) => s.filename);
  const closePreview = usePdfPreviewStore((s) => s.closePreview);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) closePreview();
      }}
    >
      <DialogContent
        className={
          "flex max-h-[92vh] h-[92vh] w-[96vw] max-w-[96vw] flex-col gap-0 overflow-hidden p-0 " +
          "sm:rounded-lg [&>button]:hidden"
        }
      >
        <DialogHeader className="flex shrink-0 flex-row flex-wrap items-center justify-between gap-2 space-y-0 border-b px-4 py-3">
          <DialogTitle className="max-w-[75%] truncate text-left text-base font-semibold">
            {filename}
          </DialogTitle>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={closePreview}
            className="shrink-0"
          >
            Cerrar
          </Button>
        </DialogHeader>
        <div className="min-h-0 flex-1 bg-muted/40">
          {url ? (
            <iframe
              src={url}
              title={filename}
              className="h-full w-full border-0"
            />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
