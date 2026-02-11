"use client";

import * as React from "react";
import {
  GridToolbarContainer,
  GridToolbarColumnsButton,
  GridToolbarFilterButton,
  GridToolbarDensitySelector,
  GridToolbarExport,
  GridToolbarQuickFilter,
  useGridApiContext,
  useGridRootProps,
} from "@mui/x-data-grid";
import Button from "@mui/material/Button";
import { FileDown } from "lucide-react";
import { generarReporteTablaPDF } from "@/lib/pdfGenerator";
import { useAuthStore } from "@/store/authStore";

interface GridToolbarWithPdfProps {
  showQuickFilter?: boolean;
  quickFilterProps?: object;
  exportPdfTitulo?: string;
  csvOptions?: object;
  printOptions?: object;
  excelOptions?: object;
}

export function GridToolbarWithPdf(props: GridToolbarWithPdfProps = {}) {
  const apiRef = useGridApiContext();
  const rootProps = useGridRootProps();
  const { user } = useAuthStore();

  const {
    showQuickFilter = false,
    quickFilterProps = {},
    exportPdfTitulo = "Reporte",
    csvOptions,
    printOptions,
    excelOptions,
  } = props;

  const handleExportPdf = React.useCallback(async () => {
    const api = apiRef.current;
    if (!api) return;

    const visibleColumns = api.getVisibleColumns?.() ?? [];
    const columnas = visibleColumns
      .filter((c: { field?: string; type?: string }) => c.field && c.type !== "actions")
      .map((c: { field: string; headerName?: string }) => ({
        field: c.field,
        headerName: c.headerName ?? c.field,
      }));

    if (!columnas.length) return;

    const getRowIds = (api as { getSortedRowIds?: () => unknown[] }).getSortedRowIds;
    const rowIds = (getRowIds?.() ?? api.getAllRowIds?.() ?? []) as unknown[];
    const rows = rowIds
      .map((id) => api.getRow?.(id))
      .filter(Boolean) as Record<string, unknown>[];

    const usuario = user?.nombre || user?.usuario || undefined;
    await generarReporteTablaPDF({
      titulo: exportPdfTitulo,
      columnas,
      rows,
      usuario: usuario ?? null,
    });
  }, [apiRef, user]);

  const hideToolbar =
    rootProps.disableColumnFilter &&
    rootProps.disableColumnSelector &&
    rootProps.disableDensitySelector &&
    !showQuickFilter;

  if (hideToolbar) return null;

  return (
    <GridToolbarContainer>
      <GridToolbarColumnsButton />
      <GridToolbarFilterButton />
      <GridToolbarDensitySelector />
      <GridToolbarExport
        csvOptions={csvOptions}
        printOptions={printOptions}
        excelOptions={excelOptions}
      />
      <Button
        size="small"
        startIcon={<FileDown size={18} />}
        onClick={handleExportPdf}
      >
        Exportar PDF
      </Button>
      <div style={{ flex: 1 }} />
      {showQuickFilter && (
        <GridToolbarQuickFilter {...quickFilterProps} />
      )}
    </GridToolbarContainer>
  );
}
