"use client";

import {
  DataGrid,
  GridToolbar,
  type DataGridProps,
  type GridValidRowModel,
} from "@mui/x-data-grid";
import { esGridLocale } from "@/lib/gridLocale";

const defaultPageSize = 25;
const pageSizeOptions = [10, 25, 50, 100];

export function AppDataGrid<R extends GridValidRowModel = any>(
  props: DataGridProps<R>
) {
  const {
    initialState,
    pageSizeOptions: propsPageSizeOptions,
    localeText,
    slots,
    slotProps,
    ...rest
  } = props;

  return (
    <DataGrid
      {...rest}
      localeText={{ ...esGridLocale, ...localeText }}
      pageSizeOptions={propsPageSizeOptions ?? pageSizeOptions}
      initialState={{
        pagination: {
          paginationModel: { pageSize: defaultPageSize, page: 0 },
        },
        sorting: {
          sortModel: [],
        },
        ...initialState,
      }}
      pagination
      sortingOrder={["asc", "desc"]}
      filterMode="client"
      slots={{
        toolbar: GridToolbar,
        ...slots,
      }}
      slotProps={{
        toolbar: {
          showQuickFilter: true,
          quickFilterProps: { debounceMs: 300 },
          ...slotProps?.toolbar,
        },
        ...slotProps,
      }}
    />
  );
}
