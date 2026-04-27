import { type GridColDef } from "@mui/x-data-grid";
import { formatNumber, formatCurrency } from "@/lib/utils";

export const fraccionesColumns: GridColDef[] = [
  { field: "numero", headerName: "Número", width: 100, flex: 0.8 },
  { field: "nombre", headerName: "Nombre", width: 200, flex: 1.5 },
  { field: "distrito", headerName: "Distrito", width: 150, flex: 1 },
  { 
    field: "numeroLotes", 
    headerName: "N° Lotes", 
    width: 100, 
    flex: 0.7,
    renderCell: (params: any) => {
      const value = params?.value ?? params?.row?.numeroLotes ?? 0;
      return <span>{formatNumber(value)}</span>;
    },
  },
  {
    field: "actions",
    headerName: "Acciones",
    width: 150,
    sortable: false,
    filterable: false,
    renderCell: () => null, // Will be populated by getColumnsFor
  },
];

export const getLotesColumns = (fracciones: any[]): GridColDef[] => [
  {
    field: "fraccionNumero",
    headerName: "Fracción N°",
    width: 120,
    flex: 0.8,
    renderCell: (params: any) => {
      if (!params) return <span />;
      const row = params.row ?? params;
      return <span>{row?.fraccion ?? ""}</span>;
    },
  },
  {
    field: "fraccionNombre",
    headerName: "Fracción",
    width: 200,
    renderCell: (params: any) => {
      if (!params) return <span />;
      const row = params.row ?? params;
      const fraccionNumero = String(row?.fraccion ?? "");
      const fr = fracciones.find((f) => String(f.numero) === fraccionNumero);
      return <span>{fr ? fr.nombre : ""}</span>;
    },
  },
  { field: "manzana", headerName: "Manzana", width: 120, flex: 0.9 },
  { field: "lote", headerName: "Lote", width: 100, flex: 0.7 },
  { 
    field: "precio", 
    headerName: "Precio", 
    width: 150, 
    flex: 1,
    renderCell: (params: any) => {
      const value = params?.value ?? params?.row?.precio ?? 0;
      return <span>{formatCurrency(Number(value))}</span>;
    },
  },
  {
    field: "superficie",
    headerName: "Superficie",
    width: 120,
    flex: 0.8,
    renderCell: (params: any) => {
      const value = params?.value ?? params?.row?.superficie ?? 0;
      return <span>{formatNumber(value)} m²</span>;
    },
  },
  {
    field: "ultimoPropietario",
    headerName: "Último Propietario",
    width: 200,
    flex: 1.2,
    valueGetter: (_value: unknown, row: any) => {
      const v = row?.ultimoPropietario ?? row?.ultimo_propietario;
      return v != null && String(v).trim() !== "" ? String(v).trim() : "";
    },
    renderCell: (params: any) => {
      if (!params) return <span />;
      const row = params.row ?? {};
      const v =
        params.value ??
        row.ultimoPropietario ??
        row.ultimo_propietario;
      const text =
        v != null && String(v).trim() !== "" ? String(v).trim() : "-";
      return <span>{text}</span>;
    },
  },
  {
    field: "estado",
    headerName: "Estado",
    width: 120,
    flex: 0.8,
    valueGetter: (_v: unknown, row: any) => row?.estado ?? "",
    renderCell: (params: any) => {
      const raw = params?.value != null ? String(params.value).trim() : "";
      if (!raw) return <span>-</span>;
      const pretty =
        raw.length > 0 ? raw.charAt(0).toUpperCase() + raw.slice(1) : raw;
      return <span>{pretty}</span>;
    },
  },
  {
    field: "actions",
    headerName: "Acciones",
    width: 150,
    sortable: false,
    filterable: false,
    renderCell: () => null, // Will be populated by getColumnsFor
  },
];

export const clientesColumns: GridColDef[] = [
  { field: "codigo", headerName: "Código", width: 100, flex: 0.8 },
  { field: "nombre", headerName: "Nombre", width: 150, flex: 1 },
  { field: "apellido", headerName: "Apellido", width: 150, flex: 1 },
  { field: "ci", headerName: "C.I.", width: 120, flex: 0.9 },
  { field: "telefono", headerName: "Teléfono", width: 130, flex: 0.9 },
  {
    field: "actions",
    headerName: "Acciones",
    width: 150,
    sortable: false,
    filterable: false,
    renderCell: () => null, // Will be populated by getColumnsFor
  },
];

export const vendedoresColumns: GridColDef[] = [
  { field: "id", headerName: "Código", width: 100, flex: 0.8 },
  { field: "nombre", headerName: "Nombre", width: 200, flex: 1.5 },
  { field: "ci", headerName: "C.I.", width: 120, flex: 0.9 },
  { field: "telefono", headerName: "Teléfono", width: 130, flex: 0.9 },
  {
    field: "activo",
    headerName: "Activo",
    width: 100,
    type: "boolean",
    flex: 0.6,
  },
  {
    field: "actions",
    headerName: "Acciones",
    width: 150,
    sortable: false,
    filterable: false,
    renderCell: () => null, // Will be populated by getColumnsFor
  },
];

export const comisionesColumns: GridColDef[] = [
  { field: "codigo", headerName: "Código", width: 120, flex: 0.8 },
  { field: "descripcion", headerName: "Descripción", width: 200, flex: 1.5 },
  { 
    field: "porcentaje", 
    headerName: "Porcentaje", 
    width: 120, 
    flex: 0.8,
    renderCell: (params: any) => {
      const value = params?.value ?? params?.row?.porcentaje ?? 0;
      return <span>{formatNumber(value)}%</span>;
    },
  },
  {
    field: "vigente",
    headerName: "Vigente",
    width: 100,
    type: "boolean",
    flex: 0.6,
  },
  {
    field: "actions",
    headerName: "Acciones",
    width: 150,
    sortable: false,
    filterable: false,
    renderCell: () => null, // Will be populated by getColumnsFor
  },
];

export const cobradoresColumns: GridColDef[] = [
  { field: "codigo", headerName: "Código", width: 100, flex: 0.8 },
  { field: "nombre", headerName: "Nombre", width: 200, flex: 1.5 },
  { field: "cedula", headerName: "C.I.", width: 120, flex: 1 },
  { field: "telefono", headerName: "Teléfono", width: 150, flex: 1 },
  { field: "direccion", headerName: "Dirección", width: 200, flex: 1.5 },
  { field: "iniciales", headerName: "Iniciales", width: 100, flex: 0.8 },
  {
    field: "activo",
    headerName: "Activo",
    width: 100,
    type: "boolean",
    flex: 0.6,
  },
  {
    field: "actions",
    headerName: "Acciones",
    width: 150,
    sortable: false,
    filterable: false,
    renderCell: () => null, // Will be populated by getColumnsFor
  },
];

export const usuariosColumns: GridColDef[] = [
  { field: "usuario", headerName: "Usuario", width: 120, flex: 0.8 },
  { field: "nombre", headerName: "Nombre", width: 200, flex: 1.5 },
  {
    field: "nivelAcceso",
    headerName: "Nivel",
    width: 150,
    flex: 1,
    renderCell: (params) => {
      const n = params.row?.nivelAcceso ?? params.value ?? 4;
      const label =
        n === 1
          ? "Administrador"
          : n === 2
          ? "Supervisor"
          : n === 3
          ? "Operador"
          : "Consulta";
      return <span>{`${n} - ${label}`}</span>;
    },
  },
  {
    field: "activo",
    headerName: "Activo",
    width: 100,
    type: "boolean",
    flex: 0.6,
  },
  {
    field: "actions",
    headerName: "Acciones",
    width: 150,
    sortable: false,
    filterable: false,
    renderCell: () => null, // Will be populated by getColumnsFor
  },
];

