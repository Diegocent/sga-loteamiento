"use client";

import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { esGridLocale } from "@/lib/gridLocale";
import { Save, Plus, Trash2, Eye, Edit, Check, X } from "lucide-react";
import { apiService } from "@/services/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";

// Mapping departments -> districts (source provided by user)
const DISTRITOS_POR_DEPARTAMENTO: Record<string, string[]> = {
  CAPITAL: ["ASUNCIÓN"],
  CONCEPCIÓN: [
    "CONCEPCIÓN",
    "BELÉN",
    "HORQUETA",
    "LORETO",
    "SAN CARLOS",
    "SAN LÁZARO",
    "YVY YA'Ú",
    "AZOTEY",
    "SGTO. JOSÉ FÉLIX LÓPEZ",
    "SAN ALFREDO",
    "PASO BARRETO",
    "ITACUÁ",
    "PASO HORQUETA",
    "ARROYITO",
  ],
  "SAN PEDRO": [
    "SAN PEDRO DEL YKUAMANDIYÚ",
    "ANTEQUERA",
    "CHORE",
    "GRAL. ELIZARDO AQUINO",
    "ITACURUBÍ DEL ROSARIO",
    "LIMA",
    "NUEVA GERMANIA",
    "SAN ESTANISLAO",
    "SAN PABLO",
    "TACUATÍ",
    "UNIÓN",
    "25 DE DICIEMBRE",
    "VILLA DEL ROSARIO",
    "GRAL. RESQUÍN",
    "YATAITY DEL NORTE",
    "GUAJAYVÍ",
    "CAPIIBARY",
    "SANTA ROSA DEL AGUARAY",
    "YRYBUCUÁ",
    "LIBERACIÓN",
    "SAN JOSÉ DEL ROSARIO",
    "SAN VICENTE PANCHOLO",
  ],
  CORDILLERA: [
    "CAACUPÉ",
    "ALTOS",
    "ARROYOS Y ESTEROS",
    "ATYRÁ",
    "CARAGUATAY",
    "EMBOSCADA",
    "EUSEBIO AYALA",
    "ISLA PUCÚ",
    "ITACURUBÍ DE LA CORDILLERA",
    "JUAN DE MENA",
    "LOMA GRANDE",
    "MBOCAYATY DEL YHAGUY",
    "NUEVA COLOMBIA",
    "PIRIBEBUY",
    "PRIMERO DE MARZO",
    "SAN BERNARDINO",
    "SANTA ELENA",
    "SAN JOSÉ OBRERO",
    "TOBATÍ",
    "VALENZUELA",
  ],
  GUAIRÁ: [
    "VILLARRICA",
    "BORJA",
    "CAPITÁN MAURICIO JOSÉ TROCHE",
    "COLONIA INDEPENDENCIA",
    "DR. BOTRELL",
    "FÉLIX PÉREZ CARDOZO",
    "GARAMBARÉ",
    "ITAPÉ",
    "ITURBE",
    "JOSÉ FASSARDI",
    "MBOCAYATY",
    "NATALICIO TALAVERA",
    "ÑUMÍ",
    "PASO YOBÁI",
    "SAN SALVADOR",
    "TEBAICUARY",
    "YATAITY DEL GUAIRÁ",
  ],
  CAAGUAZÚ: [
    "CAAGUAZÚ",
    "CORONEL OVIEDO",
    "DR. J. EULOGIO ESTIGARRIBIA",
    "DR. JUAN MANUEL FRUTOS",
    "SAN JOAQUÍN",
    "SAN JOSÉ DE LOS ARROYOS",
    "LA PASTORA",
    "NUEVA TOLEDO",
    "VAQUERÍA",
    "YHÚ",
    "3 DE FEBRERO",
    "CARAYAÓ",
    "MCAL. FCO. SOLANO LÓPEZ",
    "NUEVA LONDRES",
    "RAÚL ARSENIO OVIEDO",
    "REPATRIACIÓN",
    "R.I. 3 CORRALES",
    "SIMÓN BOLIVAR",
  ],
  CAAZAPÁ: [
    "CAAZAPÁ",
    "3 DE MAYO",
    "ABAÍ",
    "BUENA VISTA",
    "CORONEL MACIEL",
    "DR. MOISÉS S. BERTONI",
    "FULGENCIO YEGROS",
    "GRAL. HIGINIO MORÍNIGO",
    "SAN JUAN NEPOMUCENO",
    "TAVAÍ",
    "YUTY",
  ],
  ITAPÚA: [
    "ENCARNACIÓN",
    "CAMBYRETÁ",
    "CAPITÁN MIRANDA",
    "CORONEL BOGADO",
    "FRAM",
    "GENERAL ARTIGAS",
    "HOHENAU",
    "JESÚS DE TAVARANGUÉ",
    "LA PAZ",
    "OBLIGADO",
    "PIRAPÓ",
    "SAN COSME Y DAMIÁN",
    "SAN JUAN DEL PARANÁ",
    "SAN PEDRO DEL PARANÁ",
    "TRINIDAD",
    "NATALIO",
    "CARMEN DEL PARANÁ",
    "YATYTAY",
    "MAYOR JOSÉ D. OTAÑO",
    "SAN RAFAEL DEL PARANÁ",
    "BELLA VISTA",
    "CAPITÁN MEZA",
    "EDELIRA",
    "ITAPÚA POTY",
    "ALTO VERÁ",
    "TOMÁS ROMERO PEREIRA",
  ],
  MISIONES: [
    "SAN JUAN BAUTISTA",
    "AYOLAS",
    "SAN IGNACIO GUAZÚ",
    "SANTA MARÍA DE FE",
    "SANTIAGO",
    "VILLA FLORIDA",
    "YABEBIRY",
    "SAN MIGUEL",
    "SAN PATRICIO",
    "SANTA ROSA",
  ],
  PARAGUARÍ: [
    "PARAGUARÍ",
    "CARAPEGUÁ",
    "ACAHAY",
    "CAAPUCÚ",
    "CABALLERO",
    "ESCOBER",
    "LA COLMENA",
    "MBUYAPEY",
    "PIRAYÚ",
    "QUIINDY",
    "QUYQUYHÓ",
    "SAN ROQUE GONZÁLEZ DE SANTA CRUZ",
    "SAPUCAI",
    "TEBICUARYMÍ",
    "YAGUARÓN",
    "YBYCUÍ",
    "YBYTYMÍ",
    "MARÍA ANTONIA",
  ],
  "ALTO PARANÁ": [
    "CIUDAD DEL ESTE",
    "DOCTOR JUAN LEÓN MALLORQUÍN",
    "DOCTOR RAÚL PEÑA",
    "DOMINGO MARTÍNEZ DE IRALA",
    "HERNANDARIAS",
    "IRUÑA",
    "ITAKYRY",
    "JUAN EMILIO O'LEARY",
    "LOS CEDRALES",
    "MBARACAYÚ",
    "MINGA GUAZÚ",
    "MINGA PORÁ",
    "NARANJAL",
    "ÑACUNDAY",
    "PRESIDENTE FRANCO",
    "SAN ALBERTO",
    "SAN CRISTÓBAL",
    "SANTA FE DEL PARANÁ",
    "SANTA RITA",
    "SANTA ROSA DEL MONDAY",
    "TAVAPY",
    "YGUAZÚ",
  ],
  CENTRAL: [
    "AREGUÁ",
    "CAPIATÁ",
    "FERNANDO DE LA MORA",
    "GUARAMBARÉ",
    "ITÁ",
    "ITAUGUÁ",
    "J. AUGUSTO SALDÍVAR",
    "LAMBARÉ",
    "LIMPIO",
    "LUQUE",
    "MARIANO ROQUE ALONSO",
    "ÑEMBY",
    "NUEVA ITALIA",
    "SAN ANTONIO",
    "SAN LORENZO",
    "VILLA ELISA",
    "VILLETTA",
    "YPACARAÍ",
    "YPANÉ",
  ],
  ÑEEMBUCÚ: [
    "PILAR",
    "CERRITO",
    "DESMOCHADOS",
    "GENERAL JOSÉ EDUVIGIS DÍAS",
    "GUAZÚ CUÁ",
    "HUMAITÁ",
    "ISLA UMBÚ",
    "LAURELES",
    "PASO DE PATRIA",
    "SAN JUAN BAUTISTA DE ÑEEMBUCÚ",
    "TACUARAS",
    "VILLA FRANCA",
    "VILLA OLIVA",
    "VILLALBÍN",
  ],
  AMAMBAY: ["PEDRO JUAN CABALLERO", "BELLA VISTA NORTE", "CAPITÁN BADO", "KARAPAÍ", "ZANJA PYTÁ", "CERRO CORÁ"],
  CANINDEYÚ: [
    "SALTO DEL GUAIRÁ",
    "CORPUS CHRISTI",
    "CURUGUATY",
    "GENERAL FRANCISCO CABALLERO ÁLVAREZ",
    "ITANARÁ",
    "KATUETÉ",
    "LA PALOMA",
    "NUEVA ESPERANZA",
    "VILLA YGATIMÍ",
    "YASY CAÑY",
    "YPEJHÚ",
    "LAUREL",
    "PUERTO ADELA",
    "MARACANÁ",
    "YBY PYTA",
    "YBYRAROBANÁ",
  ],
  "PDTE. HAYES": [
    "VILLA HAYES",
    "BENJAMÍN ACEVAL",
    "DOCTOR JOSÉ FALCÓN",
    "GENERAL BRUGUEZ",
    "NANAWA",
    "PUERTO PINASCO",
    "TENIENTE IRALA FERNÁNDEZ",
    "NUEVA ASUNCIÓN",
    "CAMPO ACEVAL",
    "TENIENTE ESTEBAN MARTÍNEZ",
  ],
  "ALTO PARAGUAY": ["FUERTE OLIMPO", "BAHÍA NEGRA", "CAPITÁN CARMELO PERALTA", "PUERTO CASADO"],
  BOQUERON: ["FILADELFIA", "LOMA PLATA", "MARISCAL ESTIGARRIBIA", "BOQUERÓN"],
};

const DEPARTAMENTOS_LIST = Object.keys(DISTRITOS_POR_DEPARTAMENTO);

const fraccionesColumns: GridColDef[] = [
  { field: "numero", headerName: "Número", width: 100, flex: 0.8 },
  { field: "nombre", headerName: "Nombre", width: 200, flex: 1.5 },
  { field: "distrito", headerName: "Distrito", width: 150, flex: 1 },
  { field: "numeroLotes", headerName: "N° Lotes", width: 100, flex: 0.7 },
  {
    field: "actions",
    headerName: "Acciones",
    width: 150,
    renderCell: () => (
      <div className="flex gap-2">
        <Button size="sm" variant="ghost">
          <Eye className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost">
          <Edit className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    ),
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
    renderCell: () => (
      <div className="flex gap-2">
        <Button size="sm" variant="ghost">
          <Eye className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost">
          <Edit className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    ),
  },
];

export const vendedoresColumns: GridColDef[] = [
  // show the DB id directly as the vendor code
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
    renderCell: () => (
      <div className="flex gap-2">
        <Button size="sm" variant="ghost">
          <Eye className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost">
          <Edit className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    ),
  },
];

export const comisionesColumns: GridColDef[] = [
  { field: "codigo", headerName: "Código", width: 120, flex: 0.8 },
  { field: "descripcion", headerName: "Descripción", width: 200, flex: 1.5 },
  { field: "porcentaje", headerName: "Porcentaje", width: 120, flex: 0.8 },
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
    renderCell: () => (
      <div className="flex gap-2">
        <Button size="sm" variant="ghost">
          <Eye className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost">
          <Edit className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    ),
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
    renderCell: () => (
      <div className="flex gap-2">
        <Button size="sm" variant="ghost">
          <Eye className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost">
          <Edit className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    ),
  },
];

export function Catalogos() {
  const [activeTab, setActiveTab] = useState("fracciones");
  const [showForm, setShowForm] = useState<{ [key: string]: boolean }>({
    fracciones: false,
    lotes: false,
    clientes: false,
    vendedores: false,
    comisiones: false,
    usuarios: false,
  });

  // Data loaded from backend (no local mocks — initial state empty until API fills it)
  const [fracciones, setFracciones] = useState<any[]>([]);
  const [lotes, setLotes] = useState<any[]>([]);
  const [clientes, setClientes] = useState<any[]>([]);
  const [paises, setPaises] = useState<any[]>([]);
  const [vendedores, setVendedores] = useState<any[]>([]);
  const [comisiones, setComisiones] = useState<any[]>([]);
  const [usuarios, setUsuarios] = useState<any[]>([]);

  const [loading, setLoading] = useState({
    fracciones: false,
    lotes: false,
    clientes: false,
    vendedores: false,
    comisiones: false,
    usuarios: false,
  });

  const [error, setError] = useState<{ [k: string]: string | null }>({
    fracciones: null,
    lotes: null,
    clientes: null,
    vendedores: null,
    comisiones: null,
    usuarios: null,
  });

  // Dialog state for view / edit (moved inside component)
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"view" | "edit">("view");
  const [dialogTab, setDialogTab] = useState<string | null>(null);
  const [currentRecord, setCurrentRecord] = useState<any>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  // Controlled state for fracciones departamento to ensure reliable population
  const [fraccionDepartamento, setFraccionDepartamento] = useState<string>("");
  const [fraccionDistrito, setFraccionDistrito] = useState<string>("");
  const [distritoOptions, setDistritoOptions] = useState<string[]>([]);
  // Controlled fields for cliente selects so selection persists and is readable
  const [clientePais, setClientePais] = useState<string>("");
  const [clienteEstadoCivil, setClienteEstadoCivil] = useState<string>("");
  const [clienteSexo, setClienteSexo] = useState<string>("");
  // Controlled client code (read-only) to ensure consistency
  const [clienteCodigo, setClienteCodigo] = useState<string>("");
  // Controlled vendor code (read-only) to ensure consistency
  const [vendedorCodigo, setVendedorCodigo] = useState<string>("");
  // Controlled commission code (read-only)
  const [comisionCodigo, setComisionCodigo] = useState<string>("");
  // Controlled usuario code (read-only) and fields
  const [usuarioCodigo, setUsuarioCodigo] = useState<string>("");
  const [usuarioNivelAcceso, setUsuarioNivelAcceso] = useState<string>("4");
  const [usuarioActivo, setUsuarioActivo] = useState<boolean>(true);
  // Controlled booleans for fraccion commission flags
  const [fraccionPorAdministracion, setFraccionPorAdministracion] = useState<boolean>(false);
  const [fraccionPorVenta, setFraccionPorVenta] = useState<boolean>(false);
  // Draft state for the Lote form so values persist while the form is open
  const [loteDraft, setLoteDraft] = useState<Record<string, any>>({});
  const [formMode, setFormMode] = useState<"view" | "edit" | "create">("create");

  // Delete confirmation modal state
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    tab?: string;
    id?: number | null;
    row?: any;
  }>({});

  // Notification state (simple alert at top)
  const [notification, setNotification] = useState<{
    type: "success" | "error" | null;
    title?: string;
    message: string;
  }>({ type: null, message: "" });

  const showNotification = (
    type: "success" | "error",
    message?: string,
    title?: string
  ) => {

    if (type === "success") {
      setNotification({
        type,
        title: title ?? "Proceso Completado",
        message: message ?? "El registro ha sido eliminado con exito",
      });
    } else {
      setNotification({
        type,
        title: title ?? "Error",
        message: message ?? "",
      });
    }

    window.setTimeout(() => setNotification({ type: null, message: "" }), 4000);
  };

  const openView = (tab: string, row: any) => {
    // Open the corresponding create/edit form in view mode and populate fields
    setCurrentRecord(row);
    setFormMode("view");
    setShowForm((s) => ({ ...s, [tab]: true }));
    // if lote, populate controlled draft
    if (tab === "lotes") {
      // normalize row fields into loteDraft shape expected by the form
      setLoteDraft({
        fraccion__val: String(row.fraccion ?? row.fraccion_id ?? ""),
        manzana: row.manzana ?? row.manzana ?? "",
        numero: row.numero ?? row.lote ?? "",
        cuenta_catastral: row.cuenta_catastral ?? row.cuentaCatastral ?? "",
        precio: row.precio ?? "",
        estado: row.estado ?? "",
        notas: row.notas ?? "",
        frente: row.frente ?? "",
        fondo: row.fondo ?? "",
        superficie: row.superficie ?? "",
        ladoA: row.lado_a ?? row.ladoA ?? "",
        ladoB: row.lado_b ?? row.ladoB ?? "",
        ladoX: row.lado_x ?? row.ladoX ?? "",
        lindero_norte: row.lindero_norte ?? "",
        lindero_sur: row.lindero_sur ?? "",
        lindero_este: row.lindero_este ?? "",
        lindero_oeste: row.lindero_oeste ?? "",
      });
    }
    // populate DOM fields after render
    setTimeout(() => populateFormFields(tab, row, "view"), 50);
  };

  const openEdit = (tab: string, row: any) => {
    setCurrentRecord(row);
    setFormMode("edit");
    setShowForm((s) => ({ ...s, [tab]: true }));
    if (tab === "lotes") {
      // Normalizar el estado para que coincida con los valores del SelectItem
      let estadoNormalizado = row.estado ?? "";
      if (estadoNormalizado) {
        // Convertir a minúsculas y mapear valores posibles
        const estadoLower = estadoNormalizado.toLowerCase();
        if (estadoLower === "libre") estadoNormalizado = "libre";
        else if (estadoLower === "vendido") estadoNormalizado = "vendido";
        else if (estadoLower === "recuperado") estadoNormalizado = "recuperado";
        else if (estadoLower === "cancelado") estadoNormalizado = "cancelado";
        else if (estadoLower === "reservado") estadoNormalizado = "reservado";
        else if (estadoLower === "escandalo" || estadoLower === "escándalo" || estadoLower === "no-disponible" || estadoLower === "no disponible") estadoNormalizado = "no-disponible";
      }
      
      setLoteDraft({
        fraccion__val: String(row.fraccion ?? row.fraccion_id ?? ""),
        manzana: row.manzana ?? row.manzana ?? "",
        numero: row.numero ?? row.lote ?? "",
        cuenta_catastral: row.cuenta_catastral ?? row.cuentaCatastral ?? "",
        precio: row.precio ?? "",
        estado: estadoNormalizado,
        notas: row.notas ?? "",
        frente: row.frente ?? "",
        fondo: row.fondo ?? "",
        superficie: row.superficie ?? "",
        ladoA: row.lado_a ?? row.ladoA ?? "",
        ladoB: row.lado_b ?? row.ladoB ?? "",
        ladoX: row.lado_x ?? row.ladoX ?? "",
        lindero_norte: row.lindero_norte ?? "",
        lindero_sur: row.lindero_sur ?? "",
        lindero_este: row.lindero_este ?? "",
        lindero_oeste: row.lindero_oeste ?? "",
      });
    }
    setTimeout(() => populateFormFields(tab, row, "edit"), 50);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setDialogTab(null);
    setCurrentRecord(null);
    setFormData({});
  };

  const handleDialogChange = (key: string, value: any) => {
    setFormData((s) => ({ ...s, [key]: value }));
  };

  const handleDialogSave = async () => {
    if (!dialogTab || !currentRecord) return;
    try {
      const id = currentRecord.id;
      switch (dialogTab) {
        case "fracciones": {
          // Ensure departamento/distrito from controlled state are included when saving dialog edits
          const payloadFraccion = {
            ...formData,
            departamento: formData.departamento ?? fraccionDepartamento ?? getValue("departamento"),
            distrito: formData.distrito ?? fraccionDistrito ?? getValue("distrito"),
          };
          await apiService.updateFraccion(id, payloadFraccion);
          setFracciones((s) =>
            s.map((r) => (r.id === id ? { ...r, ...payloadFraccion } : r))
          );
          break;
        }
        case "lotes":
          await apiService.updateLote(id, formData);
          setLotes((s) =>
            s.map((r) => (r.id === id ? { ...r, ...formData } : r))
          );
          break;
        case "clientes":
          await apiService.updateCliente(id, formData);
          setClientes((s) =>
            s.map((r) => (r.id === id ? { ...r, ...formData } : r))
          );
          break;
        case "vendedores":
          await apiService.updateVendedor(id, formData);
          setVendedores((s) =>
            s.map((r) => (r.id === id ? { ...r, ...formData } : r))
          );
          break;
        case "comisiones":
          await apiService.updateTipoComision(id, formData);
          setComisiones((s) =>
            s.map((r) => (r.id === id ? { ...r, ...formData } : r))
          );
          break;
        case "usuarios":
          await apiService.updateUsuario(id, formData);
          setUsuarios((s) =>
            s.map((r) => (r.id === id ? { ...r, ...formData } : r))
          );
          break;
      }
      closeDialog();
    } catch (err) {
      // Error handling
    }
  };

  const handleDialogDelete = async () => {
    // Open the central delete confirmation modal for the current dialog record
    if (!dialogTab || !currentRecord) return;
    openDeleteConfirm(dialogTab, currentRecord);
  };

  const openDeleteConfirm = (tab: string, rowOrId: any) => {
    const id = rowOrId?.id ?? rowOrId ?? null;
    setDeleteTarget({ tab, id, row: rowOrId });
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = async () => {
    const tab = deleteTarget.tab;
    const id = deleteTarget.id;
    if (!tab || !id) {
      setDeleteConfirmOpen(false);
      return;
    }
    // Close modal immediately for snappier UX
    setDeleteConfirmOpen(false);

    try {
      await handleDelete(tab, id as number);

      // if the deleted item is currently open in dialog, close it
      if (dialogOpen && currentRecord && currentRecord.id === id) {
        closeDialog();
      }

      // Refresh the corresponding table by re-fetching from API
      const normalizeResp = (r: any) => (r && r.data ? r.data : r || []);
      switch (tab) {
        case "fracciones": {
          const resp = await apiService.getFracciones();
          setFracciones(normalizeResp(resp));
          break;
        }
        case "lotes": {
          const resp = await apiService.getLotes();
          setLotes(normalizeResp(resp));
          break;
        }
        case "clientes": {
          const resp = await apiService.getClientes();
          setClientes(normalizeResp(resp));
          break;
        }
        case "vendedores": {
          const resp = await apiService.getVendedores();
          setVendedores(normalizeResp(resp));
          break;
        }
        case "comisiones": {
          const resp = await apiService.getTiposComision();
          setComisiones(normalizeResp(resp));
          break;
        }
        case "usuarios": {
          const resp = await apiService.getUsuarios();
          setUsuarios(normalizeResp(resp));
          break;
        }
      }
      // show success notification
      showNotification("success", "Registro eliminado correctamente");
    } catch (err) {
      const msg = err && (err as any).message ? (err as any).message : String(err);
      showNotification("error", `Error al eliminar: ${msg}`);
    } finally {
      setDeleteTarget({});
    }
  };

  // Safe DOM helpers to avoid reading .value of null elements
  const getEl = (id: string) => document.getElementById(id) as any | null;
  const getValue = (id: string) => {
    const el = getEl(id);
    if (!el) return "";
    // inputs/selects/textarea
    if ("value" in el) return (el as any).value;
    // Radix / custom controls: check dataset.value (we set it in setElValue)
    try {
      if ((el as any).dataset && (el as any).dataset.value !== undefined) {
        return (el as any).dataset.value ?? "";
      }
    } catch (e) {
      // ignore
    }
    // fallback to textContent
    return el.textContent ?? "";
  };
  const getNumber = (id: string) => {
    const v = getValue(id);
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const getChecked = (id: string) => {
    const el = getEl(id);
    if (!el) return false;
    if ("checked" in el) return Boolean((el as any).checked);
    return false;
  };

  // Helper to populate uncontrolled form fields by id
  const setElValue = (id: string, value: any, disable?: boolean) => {
    const el = getEl(id);
    if (!el) return;
    try {
      if ("value" in el) {
        (el as any).value = value ?? "";
      } else {
        // Non-native inputs (e.g. Radix SelectTrigger) don't have .value.
        // Set a dataset attribute and visible text so getValue() can read it.
        try {
          (el as any).dataset = (el as any).dataset || {};
          (el as any).dataset.value = value ?? "";
        } catch (e) {
          // ignore dataset failures
        }
        // update visible text if possible
        try {
          // prefer to set the first text-holding child (like SelectValue span)
          const textChild = el.querySelector && el.querySelector('span');
          if (textChild && 'textContent' in textChild) {
            textChild.textContent = value ?? "";
          } else if ('textContent' in el) {
            el.textContent = value ?? "";
          }
        } catch (e) {
          // ignore
        }
      }
      if ("checked" in el) (el as any).checked = Boolean(value);
      if (typeof disable === "boolean") (el as any).disabled = disable;
    } catch (e) {
      // ignore
    }
  };

  const populateFormFields = (
    tab: string,
    record: any,
    mode: "view" | "edit" | "create"
  ) => {
    if (!record) return;
    const disabled = mode === "view";

    switch (tab) {
      case "fracciones": {
        setElValue("numeroFraccion", record.numero ?? record.id ?? "", disabled);
        setElValue("nombreFraccion", record.nombre ?? "", disabled);
        // populate distrito options according to departamento and set controlled value
        try {
          const depVal = (record.departamento || "") as string;
          // find matching department key (case-insensitive)
          const depKey = Object.keys(DISTRITOS_POR_DEPARTAMENTO).find((k) => k.toLowerCase() === String(depVal).trim().toLowerCase());
          const options = depKey ? DISTRITOS_POR_DEPARTAMENTO[depKey] : [];
          setDistritoOptions(options);
          // If record.distrito is in options, set it; otherwise keep as raw string
          const distritoVal = record.distrito ?? "";
          if (distritoVal && options.find((d) => d.toLowerCase() === String(distritoVal).trim().toLowerCase())) {
            setFraccionDistrito(distritoVal);
          } else {
            setFraccionDistrito(distritoVal ?? "");
          }
          setElValue("distrito", record.distrito ?? "", disabled);
        } catch (e) {
          setElValue("distrito", record.distrito ?? "", disabled);
        }
        setElValue("departamento", record.departamento ?? "", disabled);
        // also populate controlled state for departamento
        try {
          setFraccionDepartamento(record.departamento ?? "");
        } catch (e) {
          /* ignore */
        }
        setElValue("numeroFinca", record.numero_finca ?? "", disabled);
        setElValue("numeroPadron", record.numero_padron ?? "", disabled);
        setElValue("numeroManzanas", record.cantidad_manzanas ?? record.numeroManzanas ?? "", disabled);
        setElValue("numeroLotes", record.cantidad_lotes ?? record.numeroLotes ?? "", disabled);
        setElValue("superficieLotes", record.superficie_lotes ?? "", disabled);
        setElValue("superficieCalles", record.superficie_calles ?? "", disabled);
        setElValue("superficiePlaza", record.superficie_plaza ?? "", disabled);
        setElValue("resolucionMunicipal", record.resolucion_municipal ?? "", disabled);
        setElValue("fechaResolucion", record.fecha_resolucion ?? "", disabled);
        setElValue("propietarios", record.propietarios ?? "", disabled);
        const porAdminVal = record.comision_administracion ?? record.comisionAdministracion ?? false;
        const porVentaVal = record.comision_venta ?? record.comisionVenta ?? false;
        setElValue("porAdministracion", porAdminVal, disabled);
        setElValue("porVenta", porVentaVal, disabled);
        try {
          setFraccionPorAdministracion(Boolean(porAdminVal));
          setFraccionPorVenta(Boolean(porVentaVal));
        } catch (e) {
          /* ignore */
        }
        setElValue("porcentajeComision", record.porcentaje_comision ?? record.porcentajeComision ?? "", disabled);
        setElValue("cuotasComision", record.cuotas_comision ?? record.cuotasComision ?? "", disabled);
        setElValue("notasFraccion", record.notas ?? "", disabled);
        break;
      }
      case "lotes": {
        // loteDraft is controlled for lotes; already set elsewhere
        break;
      }
      case "clientes": {
        setClienteCodigo(record.codigo ?? record.id ?? "");
        setElValue("nombreCliente", record.nombre ?? "", disabled);
        setElValue("apellidoCliente", record.apellido ?? "", disabled);
        setElValue("ciCliente", record.cedula ?? record.ci ?? "", disabled);
        setElValue("fechaNacimiento", record.fecha_nacimiento ?? record.fechaNacimiento ?? "", disabled);
        // populate controlled states for client selects so UI and payload stay in sync
        try { setClientePais(record.pais ?? ""); } catch (e) {}
        try { setClienteEstadoCivil(record.estado_civil ?? ""); } catch (e) {}
        try { setClienteSexo(record.sexo ?? ""); } catch (e) {}
        setElValue("paisCliente", record.pais ?? "", disabled);
        setElValue("estadoCivil", record.estado_civil ?? "", disabled);
        setElValue("ciudadCliente", record.ciudad ?? "", disabled);
        setElValue("notasCliente", record.notas ?? "", disabled);
        // populate contact and labor fields
        setElValue("direccionParticular", record.direccion_particular ?? "", disabled);
        setElValue("telefonoParticular", record.telefono_particular ?? "", disabled);
        setElValue("direccionLaboral", record.direccion_laboral ?? "", disabled);
        setElValue("telefonoLaboral", record.telefono_laboral ?? "", disabled);
        setElValue("telefonoMovil", record.telefono_movil ?? "", disabled);
        setElValue("tituloCliente", record.titulo ?? "", disabled);
        break;
      }
      case "vendedores": {
        setVendedorCodigo(record.codigo ?? record.id ?? "");
        setElValue("nombreVendedor", record.nombre ?? "", disabled);
        setElValue("ciVendedor", record.cedula ?? record.ci ?? "", disabled);
        setElValue("telefonoVendedor", record.telefono ?? "", disabled);
        setElValue("direccionVendedor", record.direccion ?? "", disabled);
        setElValue("inicialesVendedor", record.iniciales ?? "", disabled);
        setElValue("vendedorActivo", record.activo ?? true, disabled);
        break;
      }
      case "comisiones": {
        // populate commission form fields
        setComisionCodigo(record.codigo ?? "");
        setElValue("codigoPlan", record.codigo ?? "", disabled);
        setElValue("descripcionPlan", record.descripcion ?? record.descripcion_plan ?? "", disabled);
        setElValue("porcentajePlan", record.porcentaje ?? record.porcentaje_comision ?? 0, disabled);
        setElValue("cuotasPlan", record.cuotas ?? record.cuotas_comision ?? "", disabled);
        setElValue("fechaDesde", record.fecha_desde ?? record.fechaDesde ?? "", disabled);
        setElValue("planVigente", record.vigente ?? record.activo ?? true, disabled);
        break;
      }
      case "usuarios": {
        // Show a read-only code for usuario (id or username) and populate controlled fields
        try {
          const code = String(record.id ?? "");
          setUsuarioCodigo(code);
        } catch (e) {
          setUsuarioCodigo("");
        }
        setElValue("usuarioLogin", record.usuario ?? record.user ?? "", disabled);
        setElValue("nombreUsuario", record.nombre ?? "", disabled);
        setElValue("inicialesUsuario", record.iniciales ?? "", disabled);
        try {
          const nivel = String(record.nivel_acceso ?? record.nivelAcceso ?? 4);
          setUsuarioNivelAcceso(nivel);
        } catch (e) {
          setUsuarioNivelAcceso("4");
        }
        setElValue("nivelAcceso", record.nivel_acceso ?? record.nivelAcceso ?? 4, disabled);
        try {
          setUsuarioActivo(Boolean(record.activo ?? true));
        } catch (e) {
          setUsuarioActivo(true);
        }
        setElValue("usuarioActivo", record.activo ?? true, disabled);
        break;
      }
    }
  };

  useEffect(() => {
    let mounted = true;

    const normalize = (r: any) => (r && r.data ? r.data : r || []);

    const loadFracciones = async () => {
      setLoading((s) => ({ ...s, fracciones: true }));
      try {
        const resp = await apiService.getFracciones();
        if (!mounted) return;
        // Normalize response and adapt backend field names to UI expectations
        const raw = normalize(resp) || [];
        // Debug: log raw fracciones coming from API to help trace missing fields
        const mapped = raw.map((f: any) => ({
          ...f,
          // Prefer explicit numero; fallback to id when missing so the grid shows something
          numero: f.numero != null ? String(f.numero) : "",

          // backend uses 'cantidad_lotes' — map to 'numeroLotes' used by the grid
          numeroLotes:
            f.cantidad_lotes != null
              ? f.cantidad_lotes
              : f.numeroLotes != null
              ? f.numeroLotes
              : 0,
        }));
        setFracciones(mapped);
        setError((s) => ({ ...s, fracciones: null }));
      } catch (err: any) {
        setError((s) => ({ ...s, fracciones: String(err) }));
      } finally {
        setLoading((s) => ({ ...s, fracciones: false }));
      }
    };

    const loadLotes = async () => {
      setLoading((s) => ({ ...s, lotes: true }));
      try {
        const resp = await apiService.getLotes();
        if (!mounted) return;
        setLotes(normalize(resp));
        setError((s) => ({ ...s, lotes: null }));
      } catch (err: any) {
        setError((s) => ({ ...s, lotes: String(err) }));
      } finally {
        setLoading((s) => ({ ...s, lotes: false }));
      }
    };

    const loadClientes = async () => {
      setLoading((s) => ({ ...s, clientes: true }));
      try {
        const resp = await apiService.getClientes();
        if (!mounted) return;
        const raw = normalize(resp) || [];
        const mapped = (raw || []).map((c: any) => ({
          ...c,
          // backend uses 'cedula' for ID card; map to 'ci' expected by grid
          ci: c.cedula ?? c.ci ?? "",
          // prefer mobile phone, then particular, then laboral, then generic telefono
          telefono:
            c.telefono_movil ??
            c.telefono_particular ??
            c.telefono_laboral ??
            c.telefono ??
            "",
        }));
        setClientes(mapped);
        setError((s) => ({ ...s, clientes: null }));
      } catch (err: any) {
        setError((s) => ({ ...s, clientes: String(err) }));
      } finally {
        setLoading((s) => ({ ...s, clientes: false }));
      }
    };

    const loadPaises = async () => {
      setLoading((s) => ({ ...s, clientes: s.clientes }));
      try {
        const resp = await apiService.getPaises();
        if (!mounted) return;
        const raw =
          resp && (resp.data || resp) ? resp.data || resp : resp || [];
        setPaises(raw);
      } catch (err: any) {
        // don't block other loads
      }
    };

    const loadVendedores = async () => {
      setLoading((s) => ({ ...s, vendedores: true }));
      try {
        const resp = await apiService.getVendedores();
        if (!mounted) return;
        const raw = normalize(resp) || [];
        const mapped = raw.map((v: any) => ({
          ...v,
          codigo: v.codigo != null ? String(v.codigo) : String(v.id ?? ""),
          ci: v.cedula ?? v.ci ?? "",
          telefono:
            v.telefono ?? v.telefono_movil ?? v.telefono_particular ?? "",
        }));
        setVendedores(mapped);
        setError((s) => ({ ...s, vendedores: null }));
      } catch (err: any) {
        setError((s) => ({ ...s, vendedores: String(err) }));
      } finally {
        setLoading((s) => ({ ...s, vendedores: false }));
      }
    };

    const loadComisiones = async () => {
      setLoading((s) => ({ ...s, comisiones: true }));
      try {
        const resp = await apiService.getTiposComision();
        if (!mounted) return;
        setComisiones(normalize(resp));
        setError((s) => ({ ...s, comisiones: null }));
      } catch (err: any) {
        setError((s) => ({ ...s, comisiones: String(err) }));
      } finally {
        setLoading((s) => ({ ...s, comisiones: false }));
      }
    };

    const loadUsuarios = async () => {
      setLoading((s) => ({ ...s, usuarios: true }));
      try {
        const resp = await apiService.getUsuarios();
        if (!mounted) return;
        // Backend returns snake_case (nivel_acceso). Map to camelCase expected by the grid.
        const raw = normalize(resp);
        const mapped = (raw || []).map((u: any) => ({
          ...u,
          codigo: u.codigo != null ? String(u.codigo) : (u.usuario ?? String(u.id ?? "")),
          nivelAcceso: u.nivel_acceso ?? u.nivelAcceso ?? 4,
        }));
        setUsuarios(mapped);
        setError((s) => ({ ...s, usuarios: null }));
      } catch (err: any) {
        setError((s) => ({ ...s, usuarios: String(err) }));
      } finally {
        setLoading((s) => ({ ...s, usuarios: false }));
      }
    };

    Promise.allSettled([
      loadFracciones(),
      loadLotes(),
      loadClientes(),
      loadVendedores(),
      loadComisiones(),
      loadUsuarios(),
      loadPaises(),
    ]);

    return () => {
      mounted = false;
    };
  }, []);

  // When switching tabs, refresh the currently active tab's data from server
  useEffect(() => {
    const normalize = (r: any) => (r && r.data ? r.data : r || []);

    const refreshTab = async (tab: string) => {
      try {
        switch (tab) {
          case "fracciones": {
            const resp = await apiService.getFracciones();
            const raw = normalize(resp) || [];
            const mapped = raw.map((f: any) => ({
              ...f,
              numero: f.numero != null ? String(f.numero) : "",
              numeroLotes:
                f.cantidad_lotes != null
                  ? f.cantidad_lotes
                  : f.numeroLotes != null
                  ? f.numeroLotes
                  : 0,
            }));
            setFracciones(mapped);
            break;
          }
          case "lotes": {
            const resp = await apiService.getLotes();
            setLotes(normalize(resp));
            break;
          }
          case "clientes": {
            const resp = await apiService.getClientes();
            const raw = normalize(resp) || [];
            const mapped = (raw || []).map((c: any) => ({
              ...c,
              ci: c.cedula ?? c.ci ?? "",
              telefono:
                c.telefono_movil ??
                c.telefono_particular ??
                c.telefono_laboral ??
                c.telefono ??
                "",
            }));
            setClientes(mapped);
            break;
          }
          case "vendedores": {
            const resp = await apiService.getVendedores();
            const raw = normalize(resp) || [];
            const mapped = raw.map((v: any) => ({
              ...v,
              codigo: v.codigo != null ? String(v.codigo) : String(v.id ?? ""),
              ci: v.cedula ?? v.ci ?? "",
              telefono: v.telefono ?? v.telefono_movil ?? v.telefono_particular ?? "",
            }));
            setVendedores(mapped);
            break;
          }
          case "comisiones": {
            const resp = await apiService.getTiposComision();
            setComisiones(normalize(resp));
            break;
          }
          case "usuarios": {
            const resp = await apiService.getUsuarios();
            const raw = normalize(resp) || [];
            const mapped = (raw || []).map((u: any) => ({
              ...u,
              codigo: u.codigo != null ? String(u.codigo) : (u.usuario ?? String(u.id ?? "")),
              nivelAcceso: u.nivel_acceso ?? u.nivelAcceso ?? 4,
            }));
            setUsuarios(mapped);
            break;
          }
        }
      } catch (err) {
        // ignore refresh errors
      }
    };

    if (activeTab) refreshTab(activeTab);
  }, [activeTab]);

  const handleAgregar = (tab: string) => {
    // If creating a new lote, initialize the draft so values persist across inner tab switches
    if (tab === "lotes") {
      setLoteDraft({
        fraccion__val: "",
        manzana: "",
        numero: "",
        cuenta_catastral: "",
        precio: "",
        estado: "",
        notas: "",
        frente: "",
        fondo: "",
        superficie: "",
        lindero_norte: "",
        lindero_sur: "",
        lindero_este: "",
        lindero_oeste: "",
      });
    }
    if (tab === "fracciones") {
      setFraccionDepartamento("");
      setFraccionDistrito("");
      setDistritoOptions([]);
      setFraccionPorAdministracion(false);
      setFraccionPorVenta(false);
    }
      if (tab === "clientes") {
      setClientePais("");
      setClienteEstadoCivil("");
      setClienteSexo("");
      setClienteCodigo("");
    }
      if (tab === "vendedores") {
          setVendedorCodigo("");
        }
          if (tab === "comisiones") {
            setComisionCodigo("");
          }
      if (tab === "usuarios") {
        setUsuarioCodigo("");
        setUsuarioNivelAcceso("4");
        setUsuarioActivo(true);
      }
    setShowForm({ ...showForm, [tab]: true });
  };

  const handleCancelar = (tab: string) => {
    // Clear draft for lotes when cancelling the create flow so next time it's fresh
    if (tab === "lotes") {
      setLoteDraft({} as any);
    }
    if (tab === "fracciones") {
      setFraccionDepartamento("");
      setFraccionPorAdministracion(false);
      setFraccionPorVenta(false);
    }
    if (tab === "clientes") {
      setClienteCodigo("");
    }
    if (tab === "comisiones") {
      setComisionCodigo("");
    }
    if (tab === "usuarios") {
      setUsuarioCodigo("");
      setUsuarioNivelAcceso("4");
      setUsuarioActivo(true);
    }
    setShowForm({ ...showForm, [tab]: false });
    setFormMode("create");
  };

  const handleDelete = async (tab: string, id: number) => {
    try {
      switch (tab) {
        case "fracciones":
          await apiService.deleteFraccion(id);
          setFracciones((s) => s.filter((r) => r.id !== id));
          break;
        case "lotes":
          await apiService.deleteLote(id);
          setLotes((s) => s.filter((r) => r.id !== id));
          break;
        case "clientes":
          await apiService.deleteCliente(id);
          setClientes((s) => s.filter((r) => r.id !== id));
          break;
        case "vendedores":
          await apiService.deleteVendedor(id);
          setVendedores((s) => s.filter((r) => r.id !== id));
          break;
        case "comisiones":
          await apiService.deleteTipoComision(id);
          setComisiones((s) => s.filter((r) => r.id !== id));
          break;
        case "usuarios":
          await apiService.deleteUsuario(id);
          setUsuarios((s) => s.filter((r) => r.id !== id));
          break;
      }
    } catch (err) {
      // Error handling
    }
  };

  const handleCreate = async (tab: string, payload: any) => {
    try {
      let created: any = null;
      switch (tab) {
        case "fracciones":
          created = await apiService.createFraccion(payload);
          break;
        case "lotes":
          created = await apiService.createLote(payload);
          break;
        case "clientes":
          created = await apiService.createCliente(payload);
          break;
        case "vendedores":
          created = await apiService.createVendedor(payload);
          break;
        case "comisiones":
          created = await apiService.createTipoComision(payload);
          break;
        case "usuarios":
          created = await apiService.createUsuario(payload);
          break;
      }

      // Close the create form immediately
      setShowForm((s) => ({ ...s, [tab]: false }));

      // Helper to normalize responses that may wrap data
      const normalizeResp = (r: any) => (r && r.data ? r.data : r || []);

      // Refresh the list from server to ensure canonical state
      try {
        switch (tab) {
          case "fracciones": {
            const resp = await apiService.getFracciones();
            // map like loadFracciones
            const raw = normalizeResp(resp) || [];
            const mapped = raw.map((f: any) => ({
              ...f,
              numero: f.numero != null ? String(f.numero) : "",
              numeroLotes:
                f.cantidad_lotes != null
                  ? f.cantidad_lotes
                  : f.numeroLotes != null
                  ? f.numeroLotes
                  : 0,
            }));
            setFracciones(mapped);
            break;
          }
          case "lotes": {
            const resp = await apiService.getLotes();
            setLotes(normalizeResp(resp));
            break;
          }
          case "clientes": {
            const resp = await apiService.getClientes();
            const raw = normalizeResp(resp) || [];
            const mapped = (raw || []).map((c: any) => ({
              ...c,
              ci: c.cedula ?? c.ci ?? "",
              telefono:
                c.telefono_movil ??
                c.telefono_particular ??
                c.telefono_laboral ??
                c.telefono ??
                "",
            }));
            setClientes(mapped);
            break;
          }
          case "vendedores": {
            const resp = await apiService.getVendedores();
            const raw = normalizeResp(resp) || [];
            const mapped = raw.map((v: any) => ({
              ...v,
              codigo: v.codigo != null ? String(v.codigo) : String(v.id ?? ""),
              ci: v.cedula ?? v.ci ?? "",
              telefono: v.telefono ?? v.telefono_movil ?? v.telefono_particular ?? "",
            }));
            setVendedores(mapped);
            break;
          }
          case "comisiones": {
            const resp = await apiService.getTiposComision();
            setComisiones(normalizeResp(resp));
            break;
          }
          case "usuarios": {
            const resp = await apiService.getUsuarios();
            const raw = normalizeResp(resp) || [];
            const mapped = (raw || []).map((u: any) => ({
              ...u,
              nivelAcceso: u.nivel_acceso ?? u.nivelAcceso ?? 4,
            }));
            setUsuarios(mapped);
            break;
          }
        }

        // Show success notification for create
        showNotification("success", "El registro se inserto con exito", "Proceso Completado");
      } catch (refreshErr) {
        // If refresh fails, still show success for create but log the issue
        showNotification("success", "El registro se inserto con exito");
      }
    } catch (err: any) {
      const body = err && err.body ? err.body : null;
      if (body && body.errors) {
        // show first field error
        const firstField = Object.keys(body.errors)[0];
        const fieldMsg = body.errors[firstField];
        const message = Array.isArray(fieldMsg) ? fieldMsg.join(", ") : String(fieldMsg);
        showNotification("error", message, "Error al insertar");
      } else if (body && body.error) {
        showNotification("error", String(body.error), "Error al insertar");
      } else {
        const msg = err && err.message ? err.message : String(err);
        showNotification("error", `Error al insertar: ${msg}`, "Error al insertar");
      }
    }
  };

  // Save a lote using the draft state (used by the Guardar Lote button)
  const saveLote = async () => {
    try {
      // determine fraccion id from the draft value (which stores the Select value: numero or id)
      let fraccion_id_val = 0;
      const first = String(loteDraft?.fraccion__val || "").trim();
      if (first) {
        const match = fracciones.find(
          (f) =>
            String(f.numero) === first ||
            String(f.id) === first ||
            String(f.__val) === first
        );
        if (match) fraccion_id_val = Number(match.id || 0);
      }

      // Validar que los linderos estén completos
      const linderoNorte = loteDraft.lindero_norte || loteDraft.linderoNorte || "";
      const linderoSur = loteDraft.lindero_sur || loteDraft.linderoSur || "";
      const linderoEste = loteDraft.lindero_este || loteDraft.linderoEste || "";
      const linderoOeste = loteDraft.lindero_oeste || loteDraft.linderoOeste || "";
      
      if (!linderoNorte.trim() || !linderoSur.trim() || !linderoEste.trim() || !linderoOeste.trim()) {
        showNotification("error", "Todos los linderos (Norte, Sur, Este, Oeste) son obligatorios", "Validación Requerida");
        return;
      }
      
      // Validar que frente y fondo estén presentes para calcular superficie
      const frente = Number(loteDraft.frente || 0);
      const fondo = Number(loteDraft.fondo || 0);
      const ladoA = Number(loteDraft.ladoA || loteDraft.lado_a || 0);
      const ladoB = Number(loteDraft.ladoB || loteDraft.lado_b || 0);
      
      if (!frente || !fondo) {
        showNotification("error", "Frente y Fondo son obligatorios para calcular la superficie", "Validación Requerida");
        return;
      }
      
      // Calcular superficie: promedio de lados opuestos
      let superficie = 0;
      if (frente && fondo && ladoA && ladoB) {
        const alturaPromedio = (ladoA + ladoB) / 2;
        const basePromedio = (frente + fondo) / 2;
        superficie = basePromedio * alturaPromedio;
      } else {
        // Fallback: solo frente * fondo si no hay lados A y B
        superficie = frente * fondo;
      }
      
      const payload: any = {
        fraccion_id: fraccion_id_val,
        manzana: loteDraft.manzana || "",
        numero: loteDraft.numero || "",
        cuenta_catastral:
          loteDraft.cuenta_catastral || loteDraft.cuentaCatastral || "",
        precio: Number(loteDraft.precio || 0),
        estado: loteDraft.estado || "",
        notas: loteDraft.notas || "",
        frente: frente,
        fondo: fondo,
        superficie: superficie,
        lado_a: Number(loteDraft.ladoA || loteDraft.lado_a || 0) || undefined,
        lado_b: Number(loteDraft.ladoB || loteDraft.lado_b || 0) || undefined,
        lado_x: Number(loteDraft.ladoX || loteDraft.lado_x || 0) || undefined,
        lindero_norte: linderoNorte.trim(),
        lindero_sur: linderoSur.trim(),
        lindero_este: linderoEste.trim(),
        lindero_oeste: linderoOeste.trim(),
      };

      if (formMode === "edit" && currentRecord && currentRecord.id) {
        // perform update (PUT) and refresh canonical list from backend
        await apiService.updateLote(currentRecord.id, payload);
        // refresh lotes from server
        try {
          const resp = await apiService.getLotes();
          const normalize = (r: any) => (r && r.data ? r.data : r || []);
          setLotes(normalize(resp));
        } catch (refreshErr) {
          // ignore refresh error
        }
        // close form and go back to list
        setShowForm((s) => ({ ...s, lotes: false }));
        setActiveTab("lotes");
        setFormMode("create");
        showNotification("success", "El lote fue actualizado con éxito", "Proceso Completado");
      } else {
        await handleCreate("lotes", payload);
      }
      // reset draft after successful save
      setLoteDraft({} as any);
    } catch (err) {
      // Error handling
    }
  };

  const [selection, setSelection] = useState<{ [k: string]: any[] }>({
    fracciones: [],
    lotes: [],
    clientes: [],
    vendedores: [],
    comisiones: [],
    usuarios: [],
  });

  // lotes columns need access to current fracciones to render names
  const lotesColumns: GridColDef[] = [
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
    { field: "precio", headerName: "Precio", width: 150, flex: 1 },
    {
      field: "ultimoPropietario",
      headerName: "Último Propietario",
      width: 200,
      flex: 1.2,
      renderCell: (params: any) => {
        if (!params) return <span />;
        const row = params.row ?? params;
        return <span>{row?.ultimoPropietario ?? "-"}</span>;
      },
    },
    { field: "estado", headerName: "Estado", width: 120, flex: 0.8 },
    {
      field: "actions",
      headerName: "Acciones",
      width: 150,
      renderCell: () => (
        <div className="flex gap-2">
          <Button size="sm" variant="ghost">
            <Eye className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="ghost">
            <Edit className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="ghost">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  // Helper to attach action handlers to a base columns array
  const getColumnsFor = (tab: string, base: GridColDef[]) => {
    return base.map((col) => {
      if (col.field === "actions") {
        return {
          ...col,
          renderCell: (params: any) => {
            const row = params?.row ?? params;
            return (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openView(tab, row)}
                >
                  <Eye className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openEdit(tab, row)}
                >
                  <Edit className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openDeleteConfirm(tab, row)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            );
          },
        } as GridColDef;
      }
      return col;
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Administración de Catálogos
        </h1>
        <p className="text-muted-foreground">
          Gestión de maestros y datos centralizados del sistema
        </p>
      </div>

      {notification.type && (
        <div className="fixed top-4 right-4 z-50 w-full max-w-sm px-4">
          <Alert
            className={
              notification.type === "success"
                ? "border border-green-600 bg-green-50"
                : undefined
            }
            variant={notification.type === "error" ? "destructive" : "default"}
          >
            {notification.type === "success" ? (
              <Check className="size-4 text-green-700" />
            ) : (
              <X className="size-4 text-destructive" />
            )}
            <AlertTitle>{notification.title ?? (notification.type === "success" ? "Proceso Completado" : "Error")}</AlertTitle>
            <AlertDescription>{notification.message}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Modal dialog used for View / Edit across catalog tabs */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(v) => (v ? setDialogOpen(true) : closeDialog())}
      >
        {dialogOpen && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {dialogMode === "view" ? "Ver" : "Editar"} {dialogTab}
              </DialogTitle>
              <DialogDescription>
                {dialogMode === "view"
                  ? "Vista detallada del registro"
                  : "Edite los campos y guarde los cambios"}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2 max-h-96 overflow-auto mt-4">
              {formData && Object.keys(formData).length > 0 ? (
                Object.keys(formData).map((k) => {
                  const val = formData[k];
                  // skip internal relations for now
                  if (k === "id") {
                    return (
                      <div
                        key={k}
                        className="flex items-center justify-between"
                      >
                        <Label className="text-sm">ID</Label>
                        <div className="text-sm">{String(val)}</div>
                      </div>
                    );
                  }
                  if (typeof val === "boolean") {
                    return (
                      <div
                        key={k}
                        className="flex items-center justify-between"
                      >
                        <Label className="text-sm">{k}</Label>
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          disabled={dialogMode === "view"}
                          onChange={(e) =>
                            handleDialogChange(k, e.target.checked)
                          }
                        />
                      </div>
                    );
                  }
                  if (typeof val === "object") {
                    return (
                      <div key={k} className="space-y-1">
                        <Label className="text-sm">{k}</Label>
                        <Textarea value={JSON.stringify(val)} readOnly />
                      </div>
                    );
                  }
                  return (
                    <div key={k} className="space-y-1">
                      <Label className="text-sm">{k}</Label>
                      {dialogMode === "view" ? (
                        <Input value={val ?? ""} readOnly />
                      ) : (
                        <Input
                          value={formData[k] ?? ""}
                          onChange={(e) =>
                            handleDialogChange(k, e.target.value)
                          }
                        />
                      )}
                    </div>
                  );
                })
              ) : (
                <div>No hay datos para mostrar</div>
              )}
            </div>

            <DialogFooter className="mt-4">
              <div className="flex gap-2">
                {dialogMode === "edit" ? (
                  <>
                    <Button variant="outline" onClick={closeDialog}>
                      Cancelar
                    </Button>
                    <Button onClick={handleDialogSave}>
                      <Save className="mr-2 h-4 w-4" /> Guardar
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="outline" onClick={closeDialog}>
                      Cerrar
                    </Button>
                    <Button
                      onClick={() => openEdit(dialogTab || "", currentRecord)}
                    >
                      <Edit className="mr-2 h-4 w-4" /> Editar
                    </Button>
                  </>
                )}
                <Button variant="destructive" onClick={handleDialogDelete}>
                  Eliminar
                </Button>
              </div>
            </DialogFooter>
            <DialogClose />
          </DialogContent>
        )}
      </Dialog>

      {/* Delete confirmation modal (centralized) */}
      <Dialog
        open={deleteConfirmOpen}
        onOpenChange={(v) => (v ? setDeleteConfirmOpen(true) : setDeleteConfirmOpen(false))}
      >
        {deleteConfirmOpen && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar eliminación</DialogTitle>
              <DialogDescription>
                ¿Está seguro que quiere eliminar ese registro?
              </DialogDescription>
            </DialogHeader>

            <DialogFooter>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
                  No
                </Button>
                <Button variant="destructive" onClick={confirmDelete}>
                  Sí, eliminar
                </Button>
              </div>
            </DialogFooter>
            <DialogClose />
          </DialogContent>
        )}
      </Dialog>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="fracciones">Fracciones</TabsTrigger>
          <TabsTrigger value="lotes">Lotes</TabsTrigger>
          <TabsTrigger value="clientes">Clientes</TabsTrigger>
          <TabsTrigger value="vendedores">Vendedores</TabsTrigger>
          <TabsTrigger value="comisiones">Comisiones</TabsTrigger>
          <TabsTrigger value="usuarios">Usuarios</TabsTrigger>
        </TabsList>

        <TabsContent value="fracciones" className="space-y-6">
          {!showForm.fracciones ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Lista de Fracciones</CardTitle>
                <div>
                  <Button onClick={() => handleAgregar("fracciones")}>
                    <Plus className="mr-2 h-4 w-4" />
                    Agregar Fracción
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={fracciones}
                    columns={getColumnsFor("fracciones", fraccionesColumns)}
                    pageSizeOptions={[10, 25, 50]}
                    disableRowSelectionOnClick
                    localeText={esGridLocale}
                  />
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Datos Generales</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="numeroFraccion">Número *</Label>
                      <Input id="numeroFraccion" placeholder="1" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="nombreFraccion">Nombre *</Label>
                      <Input id="nombreFraccion" placeholder="Fracción Norte" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="departamento">Departamento</Label>
                      <Select
                        value={fraccionDepartamento ?? ""}
                        onValueChange={(v) => {
                          setFraccionDepartamento(v);
                          // update distrito options whenever departamento changes
                          try {
                            const depKey = Object.keys(DISTRITOS_POR_DEPARTAMENTO).find((k) => k.toLowerCase() === String(v).trim().toLowerCase()) || v;
                            const options = DISTRITOS_POR_DEPARTAMENTO[depKey] ?? [];
                            setDistritoOptions(options);
                            // clear any previously selected distrito
                            setFraccionDistrito("");
                          } catch (e) {
                            setDistritoOptions([]);
                          }
                        }}
                        disabled={formMode === "view"}
                      >
                        <SelectTrigger id="departamento">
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
                      <Label htmlFor="distrito">Distrito</Label>
                      <Select
                        value={fraccionDistrito ?? ""}
                        onValueChange={(v) => setFraccionDistrito(v)}
                        disabled={formMode === "view" || !fraccionDepartamento}
                      >
                        <SelectTrigger id="distrito">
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

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="numeroFinca">N° de Finca</Label>
                      <Input id="numeroFinca" placeholder="12345" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="numeroPadron">N° de Padrón</Label>
                      <Input id="numeroPadron" placeholder="67890" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="numeroManzanas">N° de Manzanas</Label>
                      <Input
                        id="numeroManzanas"
                        type="number"
                        placeholder="10"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="numeroLotes">N° de Lotes</Label>
                    <Input id="numeroLotes" type="number" placeholder="120" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Superficie</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="superficieLotes">
                        Superficie Lotes (m²)
                      </Label>
                      <Input
                        id="superficieLotes"
                        type="number"
                        placeholder="40000"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="superficieCalles">
                        Superficie Calles (m²)
                      </Label>
                      <Input
                        id="superficieCalles"
                        type="number"
                        placeholder="8000"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="superficiePlaza">
                        Superficie Plaza (m²)
                      </Label>
                      <Input
                        id="superficiePlaza"
                        type="number"
                        placeholder="2000"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="superficieTotal">
                        Superficie Total (m²)
                      </Label>
                      <Input
                        id="superficieTotal"
                        type="number"
                        disabled
                        value="50000"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="resolucionMunicipal">
                        Resolución Municipal N°
                      </Label>
                      <Input
                        id="resolucionMunicipal"
                        placeholder="RM-2024-001"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fechaResolucion">Fecha Resolución</Label>
                      <Input id="fechaResolucion" type="date" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Propietarios y Comisiones</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="propietarios">Propietarios</Label>
                    <Input
                      id="propietarios"
                      placeholder="Nombres de propietarios"
                    />
                  </div>

                  <div className="flex gap-4">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="porAdministracion"
                        checked={fraccionPorAdministracion}
                        onCheckedChange={(v) => setFraccionPorAdministracion(Boolean(v))}
                        disabled={formMode === "view"}
                      />
                      <Label htmlFor="porAdministracion">
                        Por Administración
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="porVenta"
                        checked={fraccionPorVenta}
                        onCheckedChange={(v) => setFraccionPorVenta(Boolean(v))}
                        disabled={formMode === "view"}
                      />
                      <Label htmlFor="porVenta">Por Venta</Label>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="porcentajeComision">% Comisión</Label>
                      <Input
                        id="porcentajeComision"
                        type="number"
                        placeholder="5"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cuotasComision">Cuotas</Label>
                      <Input id="cuotasComision" placeholder="1,2,3-6,10" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notasFraccion">Notas</Label>
                    <Textarea
                      id="notasFraccion"
                      rows={3}
                      placeholder="Observaciones..."
                    />
                  </div>
                </CardContent>
              </Card>

              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => handleCancelar("fracciones")}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => {
                    const payload = {
                      numero: (
                        document.getElementById(
                          "numeroFraccion"
                        ) as HTMLInputElement
                      ).value,
                      nombre: (
                        document.getElementById(
                          "nombreFraccion"
                        ) as HTMLInputElement
                      ).value,
                      distrito: fraccionDistrito || getValue("distrito"),
                      departamento: fraccionDepartamento || getValue("departamento"),
                      numero_finca: (
                        document.getElementById(
                          "numeroFinca"
                        ) as HTMLInputElement
                      ).value,
                      numero_padron: (
                        document.getElementById(
                          "numeroPadron"
                        ) as HTMLInputElement
                      ).value,
                      cantidad_manzanas: Number(
                        (
                          document.getElementById(
                            "numeroManzanas"
                          ) as HTMLInputElement
                        ).value || 0
                      ),
                      cantidad_lotes: Number(
                        (
                          document.getElementById(
                            "numeroLotes"
                          ) as HTMLInputElement
                        ).value || 0
                      ),
                      superficie_lotes: Number(
                        (
                          document.getElementById(
                            "superficieLotes"
                          ) as HTMLInputElement
                        ).value || 0
                      ),
                      superficie_calles: Number(
                        (
                          document.getElementById(
                            "superficieCalles"
                          ) as HTMLInputElement
                        ).value || 0
                      ),
                      superficie_plaza: Number(
                        (
                          document.getElementById(
                            "superficiePlaza"
                          ) as HTMLInputElement
                        ).value || 0
                      ),
                      resolucion_municipal: (
                        document.getElementById(
                          "resolucionMunicipal"
                        ) as HTMLInputElement
                      ).value,
                      propietarios: (
                        document.getElementById(
                          "propietarios"
                        ) as HTMLInputElement
                      ).value,
                      fecha_resolucion: getValue("fechaResolucion") || null,
                      comision_administracion: fraccionPorAdministracion,
                      comision_venta: fraccionPorVenta,
                      cuotas_comision: (
                        document.getElementById(
                          "cuotasComision"
                        ) as HTMLInputElement
                      ).value,
                      notas: (
                        document.getElementById(
                          "notasFraccion"
                        ) as HTMLInputElement
                      ).value,
                    };
                    handleCreate("fracciones", payload);
                  }}
                >
                  {" "}
                  <Save className="mr-2 h-4 w-4" /> Guardar
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="lotes" className="space-y-6">
          {!showForm.lotes ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Lista de Lotes</CardTitle>
                <div>
                  <Button onClick={() => handleAgregar("lotes")}>
                    <Plus className="mr-2 h-4 w-4" />
                    Agregar Lote
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={lotes}
                    columns={getColumnsFor("lotes", lotesColumns)}
                    pageSizeOptions={[10, 25, 50]}
                    disableRowSelectionOnClick
                    localeText={esGridLocale}
                  />
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Definir Lote</CardTitle>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="general">
                  <TabsList>
                    <TabsTrigger value="general">General</TabsTrigger>
                    <TabsTrigger value="superficie">Superficie</TabsTrigger>
                  </TabsList>

                  <TabsContent value="general" className="space-y-4 pt-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="fraccionLote">Fracción N° *</Label>
                        <Select
                          value={loteDraft.fraccion__val ?? ""}
                          onValueChange={(v) =>
                            setLoteDraft((s) => ({ ...s, fraccion__val: v }))
                          }
                          disabled={formMode === "view"}
                        >
                          <SelectTrigger id="fraccionLote">
                            <SelectValue placeholder="Seleccionar" />
                          </SelectTrigger>
                          <SelectContent>
                            {fracciones
                              .map((f) => ({
                                ...f,
                                __val: String(f.numero ?? f.id ?? ""),
                              }))
                              .filter(
                                (f) => (f.__val || "").toString().trim() !== ""
                              )
                              .map((f) => (
                                <SelectItem
                                  key={f.id ?? f.__val}
                                  value={f.__val}
                                >
                                  {`${f.numero ?? f.__val} - ${
                                    f.nombre ?? "(sin nombre)"
                                  }`}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="manzanaLote">Manzana N° *</Label>
                        <Input
                          id="manzanaLote"
                          type="text"
                          placeholder="1"
                          value={loteDraft.manzana ?? ""}
                          onChange={(e) =>
                            setLoteDraft((s) => ({
                              ...s,
                              manzana: e.target.value,
                            }))
                          }
                          disabled={formMode === "view"}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="loteNumero">Lote N° *</Label>
                        <Input
                          id="loteNumero"
                          type="text"
                          placeholder="1"
                          value={loteDraft.numero ?? ""}
                          onChange={(e) =>
                            setLoteDraft((s) => ({
                              ...s,
                              numero: e.target.value,
                            }))
                          }
                          disabled={formMode === "view"}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="cuentaCatastral">
                          Cuenta Catastral
                        </Label>
                        <Input
                          id="cuentaCatastral"
                          placeholder="CC-001-001-001"
                          value={
                            loteDraft.cuenta_catastral ??
                            loteDraft.cuentaCatastral ??
                            ""
                          }
                          onChange={(e) =>
                            setLoteDraft((s) => ({
                              ...s,
                              cuenta_catastral: e.target.value,
                            }))
                          }
                          disabled={formMode === "view"}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="precioLote">Precio *</Label>
                        <Input
                          id="precioLote"
                          type="number"
                          placeholder="50000000"
                          value={loteDraft.precio ?? ""}
                          onChange={(e) =>
                            setLoteDraft((s) => ({
                              ...s,
                              precio: e.target.value,
                            }))
                          }
                          disabled={formMode === "view"}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="estadoLote">Estado *</Label>
                      <Select
                        value={loteDraft.estado ?? ""}
                        onValueChange={(v) =>
                          setLoteDraft((s) => ({ ...s, estado: v }))
                        }
                        disabled={formMode === "view"}
                      >
                        <SelectTrigger id="estadoLote">
                          <SelectValue placeholder="Seleccionar estado" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="libre">Libre</SelectItem>
                          <SelectItem value="vendido">Vendido</SelectItem>
                          <SelectItem value="recuperado">Recuperado</SelectItem>
                          <SelectItem value="cancelado">Cancelado</SelectItem>
                          <SelectItem value="reservado">Reservado</SelectItem>
                          <SelectItem value="no-disponible">
                            Escandalo/No disponible
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="notasLote">Notas</Label>
                      <Textarea
                        id="notasLote"
                        rows={4}
                        placeholder="Observaciones del lote..."
                        value={loteDraft.notas ?? ""}
                        onChange={(e) =>
                          setLoteDraft((s) => ({ ...s, notas: e.target.value }))
                        }
                        disabled={formMode === "view"}
                      />
                    </div>
                  </TabsContent>

                  <TabsContent value="superficie" className="space-y-4 pt-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="frente">Frente (m)</Label>
                        <Input
                          id="frente"
                          type="number"
                          step="0.01"
                          placeholder="10.00"
                          value={loteDraft.frente ?? ""}
                          onChange={(e) => {
                            const newFrente = e.target.value;
                            setLoteDraft((s) => {
                              const fondoVal = Number(s.fondo || 0);
                              const frenteVal = Number(newFrente || 0);
                              const ladoAVal = Number(s.ladoA || s.lado_a || 0);
                              const ladoBVal = Number(s.ladoB || s.lado_b || 0);
                              
                              // Calcular superficie: promedio de lados opuestos
                              let superficie = 0;
                              if (frenteVal && fondoVal && ladoAVal && ladoBVal) {
                                const alturaPromedio = (ladoAVal + ladoBVal) / 2;
                                const basePromedio = (frenteVal + fondoVal) / 2;
                                superficie = basePromedio * alturaPromedio;
                              } else if (frenteVal && fondoVal) {
                                superficie = frenteVal * fondoVal;
                              }
                              
                              return {
                                ...s,
                                frente: newFrente,
                                superficie: Number(superficie.toFixed(2)),
                              };
                            });
                          }}
                          disabled={formMode === "view"}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="fondo">Fondo (m)</Label>
                        <Input
                          id="fondo"
                          type="number"
                          step="0.01"
                          placeholder="20.00"
                          value={loteDraft.fondo ?? ""}
                          onChange={(e) => {
                            const newFondo = e.target.value;
                            setLoteDraft((s) => {
                              const frenteVal = Number(s.frente || 0);
                              const fondoVal = Number(newFondo || 0);
                              const ladoAVal = Number(s.ladoA || s.lado_a || 0);
                              const ladoBVal = Number(s.ladoB || s.lado_b || 0);
                              
                              // Calcular superficie: promedio de lados opuestos
                              let superficie = 0;
                              if (frenteVal && fondoVal && ladoAVal && ladoBVal) {
                                const alturaPromedio = (ladoAVal + ladoBVal) / 2;
                                const basePromedio = (frenteVal + fondoVal) / 2;
                                superficie = basePromedio * alturaPromedio;
                              } else if (frenteVal && fondoVal) {
                                superficie = frenteVal * fondoVal;
                              }
                              
                              return {
                                ...s,
                                fondo: newFondo,
                                superficie: Number(superficie.toFixed(2)),
                              };
                            });
                          }}
                          disabled={formMode === "view"}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="superficie">Superficie (m²)</Label>
                        <Input
                          id="superficie"
                          type="number"
                          disabled
                          value={String(loteDraft.superficie ?? "")}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="ladoA">Lado A (m)</Label>
                        <Input
                          id="ladoA"
                          type="number"
                          step="0.01"
                          placeholder="10.00"
                          value={loteDraft.ladoA ?? ""}
                          onChange={(e) => {
                            const newLadoA = e.target.value;
                            setLoteDraft((s) => {
                              const frenteVal = Number(s.frente || 0);
                              const fondoVal = Number(s.fondo || 0);
                              const ladoAVal = Number(newLadoA || 0);
                              const ladoBVal = Number(s.ladoB || s.lado_b || 0);
                              
                              // Calcular superficie: promedio de lados opuestos
                              let superficie = 0;
                              if (frenteVal && fondoVal && ladoAVal && ladoBVal) {
                                const alturaPromedio = (ladoAVal + ladoBVal) / 2;
                                const basePromedio = (frenteVal + fondoVal) / 2;
                                superficie = basePromedio * alturaPromedio;
                              } else if (frenteVal && fondoVal) {
                                superficie = frenteVal * fondoVal;
                              }
                              
                              return {
                                ...s,
                                ladoA: newLadoA,
                                superficie: Number(superficie.toFixed(2)),
                              };
                            });
                          }}
                          disabled={formMode === "view"}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ladoB">Lado B (m)</Label>
                        <Input
                          id="ladoB"
                          type="number"
                          step="0.01"
                          placeholder="20.00"
                          value={loteDraft.ladoB ?? ""}
                          onChange={(e) => {
                            const newLadoB = e.target.value;
                            setLoteDraft((s) => {
                              const frenteVal = Number(s.frente || 0);
                              const fondoVal = Number(s.fondo || 0);
                              const ladoAVal = Number(s.ladoA || s.lado_a || 0);
                              const ladoBVal = Number(newLadoB || 0);
                              
                              // Calcular superficie: promedio de lados opuestos
                              let superficie = 0;
                              if (frenteVal && fondoVal && ladoAVal && ladoBVal) {
                                const alturaPromedio = (ladoAVal + ladoBVal) / 2;
                                const basePromedio = (frenteVal + fondoVal) / 2;
                                superficie = basePromedio * alturaPromedio;
                              } else if (frenteVal && fondoVal) {
                                superficie = frenteVal * fondoVal;
                              }
                              
                              return {
                                ...s,
                                ladoB: newLadoB,
                                superficie: Number(superficie.toFixed(2)),
                              };
                            });
                          }}
                          disabled={formMode === "view"}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ladoX">Lado X (m)</Label>
                        <Input
                          id="ladoX"
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={loteDraft.ladoX ?? ""}
                          onChange={(e) =>
                            setLoteDraft((s) => ({
                              ...s,
                              ladoX: e.target.value,
                            }))
                          }
                          disabled={formMode === "view"}
                        />
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h4 className="font-medium">Linderos *</h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="linderoNorte">Norte *</Label>
                          <Input
                            id="linderoNorte"
                            placeholder="Calle Principal"
                            value={
                              loteDraft.lindero_norte ??
                              loteDraft.linderoNorte ??
                              ""
                            }
                            onChange={(e) =>
                              setLoteDraft((s) => ({
                                ...s,
                                lindero_norte: e.target.value,
                              }))
                            }
                            disabled={formMode === "view"}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="linderoSur">Sur *</Label>
                          <Input
                            id="linderoSur"
                            placeholder="Lote 2"
                            value={
                              loteDraft.lindero_sur ??
                              loteDraft.linderoSur ??
                              ""
                            }
                            onChange={(e) =>
                              setLoteDraft((s) => ({
                                ...s,
                                lindero_sur: e.target.value,
                              }))
                            }
                            disabled={formMode === "view"}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="linderoEste">Este *</Label>
                          <Input
                            id="linderoEste"
                            placeholder="Lote 5"
                            value={
                              loteDraft.lindero_este ??
                              loteDraft.linderoEste ??
                              ""
                            }
                            onChange={(e) =>
                              setLoteDraft((s) => ({
                                ...s,
                                lindero_este: e.target.value,
                              }))
                            }
                            disabled={formMode === "view"}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="linderoOeste">Oeste *</Label>
                          <Input
                            id="linderoOeste"
                            placeholder="Avenida Central"
                            value={
                              loteDraft.lindero_oeste ??
                              loteDraft.linderoOeste ??
                              ""
                            }
                            onChange={(e) =>
                              setLoteDraft((s) => ({
                                ...s,
                                lindero_oeste: e.target.value,
                              }))
                            }
                            disabled={formMode === "view"}
                            required
                          />
                        </div>
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>

                <div className="mt-6 flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => handleCancelar("lotes")}
                  >
                    Cancelar
                  </Button>
                  <Button onClick={saveLote} disabled={formMode === "view"}>
                    {" "}
                    <Save className="mr-2 h-4 w-4" /> Guardar Lote
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="clientes" className="space-y-6">
          {!showForm.clientes ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Lista de Clientes</CardTitle>
                <div>
                  <Button onClick={() => handleAgregar("clientes")}>
                    <Plus className="mr-2 h-4 w-4" />
                    Agregar Cliente
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={clientes}
                    columns={getColumnsFor("clientes", clientesColumns)}
                    pageSizeOptions={[10, 25, 50]}
                    disableRowSelectionOnClick
                    localeText={esGridLocale}
                  />
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Información Personal</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="codigoCliente">Código cliente</Label>
                      <Input id="codigoCliente" placeholder="(auto)" value={clienteCodigo ?? ""} disabled readOnly />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="nombreCliente">Nombre *</Label>
                      <Input id="nombreCliente" placeholder="Juan" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="apellidoCliente">Apellido *</Label>
                      <Input id="apellidoCliente" placeholder="Pérez" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="ciCliente">C.I. Nº</Label>
                      <Input id="ciCliente" placeholder="1.234.567" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fechaNacimiento">
                        Fecha de Nacimiento
                      </Label>
                      <Input id="fechaNacimiento" type="date" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="paisCliente">País</Label>
                      <Select
                        value={clientePais ?? ""}
                        onValueChange={(v) => setClientePais(v)}
                        disabled={formMode === "view"}
                      >
                        <SelectTrigger id="paisCliente">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                        <SelectContent>
                          {paises.map((p) => (
                            <SelectItem key={p.id} value={p.nombre}>
                              {p.nombre}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="estadoCivil">Estado Civil</Label>
                      <Select
                        value={clienteEstadoCivil ?? ""}
                        onValueChange={(v) => setClienteEstadoCivil(v)}
                        disabled={formMode === "view"}
                      >
                        <SelectTrigger id="estadoCivil">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="soltero">Soltero/a</SelectItem>
                          <SelectItem value="casado">Casado/a</SelectItem>
                          <SelectItem value="divorciado">Divorciado/a</SelectItem>
                          <SelectItem value="viudo">Viudo/a</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="sexoCliente">Sexo</Label>
                      <Select
                        value={clienteSexo ?? ""}
                        onValueChange={(v) => setClienteSexo(v)}
                        disabled={formMode === "view"}
                      >
                        <SelectTrigger id="sexoCliente">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="masculino">Masculino</SelectItem>
                          <SelectItem value="femenino">Femenino</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="tituloCliente">Título</Label>
                      <Input id="tituloCliente" placeholder="Ing., Dr., Lic." />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Datos de Contacto</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="direccionParticular">
                        Dirección particular
                      </Label>
                      <Input
                        id="direccionParticular"
                        placeholder="Calle y número"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="telefonoParticular">
                        Teléfono particular
                      </Label>
                      <Input
                        id="telefonoParticular"
                        placeholder="(021) 123-456"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="direccionLaboral">
                        Dirección laboral
                      </Label>
                      <Input
                        id="direccionLaboral"
                        placeholder="Dirección de trabajo"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="telefonoLaboral">Teléfono laboral</Label>
                      <Input id="telefonoLaboral" placeholder="(021) 654-321" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="telefonoMovil">Teléfono móvil</Label>
                    <Input id="telefonoMovil" placeholder="0981-123456" />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notasCliente">Notas</Label>
                    <Textarea
                      id="notasCliente"
                      rows={4}
                      placeholder="Observaciones sobre el cliente..."
                    />
                  </div>
                </CardContent>
              </Card>

                <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => handleCancelar("clientes")}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={async () => {
                    const payload = {
                      nombre: (
                        document.getElementById(
                          "nombreCliente"
                        ) as HTMLInputElement
                      ).value,
                      apellido: (
                        document.getElementById(
                          "apellidoCliente"
                        ) as HTMLInputElement
                      ).value,
                      cedula: (
                        document.getElementById("ciCliente") as HTMLInputElement
                      ).value,
                      fecha_nacimiento: (
                        document.getElementById(
                          "fechaNacimiento"
                        ) as HTMLInputElement
                      ).value,
                      pais: clientePais || getValue("paisCliente"),
                      estado_civil: clienteEstadoCivil || getValue("estadoCivil"),
                      sexo: clienteSexo || getValue("sexoCliente"),
                      titulo: (
                        document.getElementById(
                          "tituloCliente"
                        ) as HTMLInputElement
                      ).value,
                      direccion_particular: (
                        document.getElementById(
                          "direccionParticular"
                        ) as HTMLInputElement
                      ).value,
                      telefono_particular: (
                        document.getElementById(
                          "telefonoParticular"
                        ) as HTMLInputElement
                      ).value,
                      direccion_laboral: (
                        document.getElementById(
                          "direccionLaboral"
                        ) as HTMLInputElement
                      ).value,
                      telefono_laboral: (
                        document.getElementById(
                          "telefonoLaboral"
                        ) as HTMLInputElement
                      ).value,
                      telefono_movil: (
                        document.getElementById(
                          "telefonoMovil"
                        ) as HTMLInputElement
                      ).value,
                      notas: (
                        document.getElementById(
                          "notasCliente"
                        ) as HTMLInputElement
                      ).value,
                    };

                    try {
                      if (formMode === "edit" && currentRecord && currentRecord.id) {
                        await apiService.updateCliente(currentRecord.id, payload);
                        // refresh clients list from server
                        try {
                          const resp = await apiService.getClientes();
                          const normalize = (r: any) => (r && r.data ? r.data : r || []);
                          const raw = normalize(resp) || [];
                          const mapped = (raw || []).map((c: any) => ({
                            ...c,
                            ci: c.cedula ?? c.ci ?? "",
                            telefono:
                              c.telefono_movil ??
                              c.telefono_particular ??
                              c.telefono_laboral ??
                              c.telefono ??
                              "",
                          }));
                          setClientes(mapped);
                        } catch (refreshErr) {
                          // ignore refresh err
                        }
                        setShowForm((s) => ({ ...s, clientes: false }));
                        setFormMode("create");
                        showNotification("success", "Cliente actualizado correctamente", "Proceso Completado");
                      } else {
                        await handleCreate("clientes", payload);
                      }
                    } catch (err) {
                      showNotification("error", "Error al guardar el cliente");
                    }
                  }}
                >
                  <Save className="mr-2 h-4 w-4" /> Guardar Cliente
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="vendedores" className="space-y-6">
          {!showForm.vendedores ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Lista de Vendedores</CardTitle>
                <div>
                  <Button onClick={() => handleAgregar("vendedores")}>
                    <Plus className="mr-2 h-4 w-4" />
                    Agregar Vendedor
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={vendedores}
                    columns={getColumnsFor("vendedores", vendedoresColumns)}
                    pageSizeOptions={[10, 25, 50]}
                    disableRowSelectionOnClick
                    localeText={esGridLocale}
                  />
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Gestión de Vendedores</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="codigoVendedor">Código</Label>
                    <Input
                      id="codigoVendedor"
                      placeholder="Se generará automáticamente"
                      value={vendedorCodigo ?? ""}
                      disabled
                      readOnly
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nombreVendedor">Nombre *</Label>
                    <Input id="nombreVendedor" placeholder="Nombre completo" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="ciVendedor">C.I.</Label>
                    <Input id="ciVendedor" placeholder="1.234.567" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="telefonoVendedor">Teléfono</Label>
                    <Input id="telefonoVendedor" placeholder="(021) 123-456" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="direccionVendedor">Dirección</Label>
                    <Input
                      id="direccionVendedor"
                      placeholder="Dirección completa"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="inicialesVendedor">Iniciales</Label>
                    <Input
                      id="inicialesVendedor"
                      placeholder="JP"
                      maxLength={3}
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox id="vendedorActivo" defaultChecked />
                  <Label htmlFor="vendedorActivo">Activo</Label>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => handleCancelar("vendedores")}
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={async () => {
                      const payload = {
                        nombre: (
                          document.getElementById(
                            "nombreVendedor"
                          ) as HTMLInputElement
                        ).value,
                        cedula: (
                          document.getElementById(
                            "ciVendedor"
                          ) as HTMLInputElement
                        ).value,
                        telefono: (
                          document.getElementById(
                            "telefonoVendedor"
                          ) as HTMLInputElement
                        ).value,
                        direccion: (
                          document.getElementById(
                            "direccionVendedor"
                          ) as HTMLInputElement
                        ).value,
                        iniciales: (
                          document.getElementById(
                            "inicialesVendedor"
                          ) as HTMLInputElement
                        ).value,
                        activo: (
                          document.getElementById(
                            "vendedorActivo"
                          ) as HTMLInputElement
                        ).checked,
                      };

                      try {
                        if (formMode === "edit" && currentRecord && currentRecord.id) {
                          await apiService.updateVendedor(currentRecord.id, payload);
                          // refresh vendedores list from server
                          try {
                            const resp = await apiService.getVendedores();
                            const normalize = (r: any) => (r && r.data ? r.data : r || []);
                            const raw = normalize(resp) || [];
                            const mapped = raw.map((v: any) => ({
                              ...v,
                            }));
                            setVendedores(mapped);
                          } catch (refreshErr) {
                            // ignore refresh err
                          }
                          setShowForm((s) => ({ ...s, vendedores: false }));
                          setFormMode("create");
                          showNotification("success", "Vendedor actualizado correctamente", "Proceso Completado");
                        } else {
                          await handleCreate("vendedores", payload);
                        }
                      } catch (err) {
                        showNotification("error", "Error al guardar el vendedor");
                      }
                    }}
                  >
                    <Save className="mr-2 h-4 w-4" /> Guardar
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="comisiones" className="space-y-6">
          {!showForm.comisiones ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Lista de Tipos de Comisión</CardTitle>
                <div>
                  <Button onClick={() => handleAgregar("comisiones")}>
                    <Plus className="mr-2 h-4 w-4" />
                    Agregar Tipo de Comisión
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={comisiones}
                    columns={getColumnsFor("comisiones", comisionesColumns)}
                    pageSizeOptions={[10, 25, 50]}
                    disableRowSelectionOnClick
                    localeText={esGridLocale}
                  />
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Tipos de Comisión</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="codigoPlan">Código plan</Label>
                    <Input id="codigoPlan" placeholder="PLAN-001" value={comisionCodigo ?? ""} disabled readOnly />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="descripcionPlan">Descripción *</Label>
                    <Input id="descripcionPlan" placeholder="Plan Estándar" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="porcentajePlan">Porcentaje *</Label>
                    <Input id="porcentajePlan" type="number" placeholder="5" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cuotasPlan">Cuotas</Label>
                    <Input id="cuotasPlan" placeholder="1-36 o 1,2,3-6,10,12" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center space-x-2">
                    <Checkbox id="planVigente" defaultChecked />
                    <Label htmlFor="planVigente">Vigente</Label>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fechaDesde">Fecha desde</Label>
                    <Input id="fechaDesde" type="date" />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => handleCancelar("comisiones")}
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={async () => {
                      const codigoVal = (
                        document.getElementById("codigoPlan") as HTMLInputElement
                      ).value;
                      const descripcionVal = (
                        document.getElementById("descripcionPlan") as HTMLInputElement
                      ).value;
                      const porcentajeVal = Number(
                        (document.getElementById("porcentajePlan") as HTMLInputElement).value || 0
                      );
                      const cuotasRaw = (
                        document.getElementById("cuotasPlan") as HTMLInputElement
                      ).value;
                      const fechaDesdeVal = (
                        document.getElementById("fechaDesde") as HTMLInputElement
                      ).value || null;
                      const vigenteVal = (
                        document.getElementById("planVigente") as HTMLInputElement
                      ).checked;

                      // cuotas must be an integer
                      let cuotasVal: number | null = null;
                      if (cuotasRaw !== "") {
                        const parsed = parseInt(cuotasRaw, 10);
                        if (Number.isNaN(parsed)) {
                          showNotification("error", "El campo 'Cuotas' debe ser un número entero");
                          return;
                        }
                        cuotasVal = parsed;
                      }

                      const payload = {
                        codigo: codigoVal,
                        descripcion: descripcionVal,
                        porcentaje: porcentajeVal,
                        cuotas: cuotasVal,
                        vigente: vigenteVal,
                        fecha_desde: fechaDesdeVal,
                      };

                      try {
                        if (formMode === "edit" && currentRecord && currentRecord.id) {
                          await apiService.updateTipoComision(currentRecord.id, payload);
                          // refresh comisiones list
                          try {
                            const resp = await apiService.getTiposComision();
                            const normalize = (r: any) => (r && r.data ? r.data : r || []);
                            const raw = normalize(resp) || [];
                            setComisiones(raw);
                          } catch (refreshErr) {
                            // ignore refresh err
                          }
                          setShowForm((s) => ({ ...s, comisiones: false }));
                          setFormMode("create");
                          showNotification("success", "Tipo de comisión actualizado correctamente", "Proceso Completado");
                        } else {
                          await handleCreate("comisiones", payload);
                        }
                      } catch (err) {
                        showNotification("error", "Error al guardar el tipo de comisión");
                      }
                    }}
                  >
                    <Save className="mr-2 h-4 w-4" /> Guardar
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="usuarios" className="space-y-6">
          {!showForm.usuarios ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Lista de Usuarios</CardTitle>
                <div>
                  <Button onClick={() => handleAgregar("usuarios")}>
                    <Plus className="mr-2 h-4 w-4" />
                    Agregar Usuario
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={usuarios}
                    columns={getColumnsFor("usuarios", usuariosColumns)}
                    pageSizeOptions={[10, 25, 50]}
                    disableRowSelectionOnClick
                    localeText={esGridLocale}
                  />
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Datos del Usuario</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="codigoUsuario">Código usuario</Label>
                    <Input id="codigoUsuario" placeholder="(auto)" value={usuarioCodigo ?? ""} disabled readOnly />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="usuarioLogin">Usuario *</Label>
                    <Input id="usuarioLogin" placeholder="nombre.usuario" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nombreUsuario">Nombre *</Label>
                    <Input id="nombreUsuario" placeholder="Nombre completo" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="inicialesUsuario">Iniciales</Label>
                    <Input
                      id="inicialesUsuario"
                      placeholder="ABC"
                      maxLength={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nivelAcceso">Nivel de acceso *</Label>
                    <Select
                      value={usuarioNivelAcceso ?? ""}
                      onValueChange={(v) => setUsuarioNivelAcceso(v)}
                      disabled={formMode === "view"}
                    >
                      <SelectTrigger id="nivelAcceso">
                        <SelectValue placeholder="Seleccionar nivel" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 - Administrador</SelectItem>
                        <SelectItem value="2">2 - Supervisor</SelectItem>
                        <SelectItem value="3">3 - Operador</SelectItem>
                        <SelectItem value="4">4 - Consulta</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="passwordUsuario">Contraseña *</Label>
                    <Input
                      id="passwordUsuario"
                      type="password"
                      placeholder="••••••••"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmarPassword">
                      Confirmar contraseña *
                    </Label>
                    <Input
                      id="confirmarPassword"
                      type="password"
                      placeholder="••••••••"
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox id="usuarioActivo" checked={usuarioActivo} onCheckedChange={(v) => setUsuarioActivo(Boolean(v))} disabled={formMode === 'view'} />
                  <Label htmlFor="usuarioActivo">Activo</Label>
                </div>

                <div className="rounded-lg bg-muted p-4">
                  <h4 className="font-medium mb-2">Niveles de Acceso:</h4>
                  <ul className="text-sm space-y-1 text-muted-foreground">
                    <li>
                      <strong>1 - Administrador:</strong> Acceso completo al
                      sistema
                    </li>
                    <li>
                      <strong>2 - Supervisor:</strong> Gestión y supervisión de
                      operaciones
                    </li>
                    <li>
                      <strong>3 - Operador:</strong> Operaciones diarias y
                      registro de datos
                    </li>
                    <li>
                      <strong>4 - Consulta:</strong> Solo lectura, sin permisos
                      de edición
                    </li>
                  </ul>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => handleCancelar("usuarios")}
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={async () => {
                      // gather values
                      const nombreVal = (document.getElementById("nombreUsuario") as HTMLInputElement).value;
                      const inicialesVal = (document.getElementById("inicialesUsuario") as HTMLInputElement).value;
                      const nivelVal = Number(usuarioNivelAcceso || getValue("nivelAcceso") || 4);
                      const passwordVal = (document.getElementById("passwordUsuario") as HTMLInputElement).value;
                      const confirmVal = (document.getElementById("confirmarPassword") as HTMLInputElement).value;
                      const activoVal = usuarioActivo || getChecked("usuarioActivo");

                      // validate: on create password is required and must be >=6 and match confirmation
                      if (formMode !== "edit") {
                        if (!passwordVal || String(passwordVal).trim().length < 6) {
                          showNotification("error", "La contraseña es obligatoria y debe tener al menos 6 caracteres", "Error de validación");
                          return;
                        }
                        if (passwordVal !== confirmVal) {
                          showNotification("error", "La contraseña y su confirmación no coinciden", "Error de validación");
                          return;
                        }
                      } else {
                        // edit: password is optional; if provided it must meet length and match
                        if (passwordVal && String(passwordVal).trim().length > 0) {
                          if (String(passwordVal).trim().length < 6) {
                            showNotification("error", "La contraseña debe tener al menos 6 caracteres", "Error de validación");
                            return;
                          }
                          if (passwordVal !== confirmVal) {
                            showNotification("error", "La contraseña y su confirmación no coinciden", "Error de validación");
                            return;
                          }
                        }
                      }

                      const payload: any = {
                        nombre: nombreVal,
                        iniciales: inicialesVal,
                        nivel_acceso: nivelVal,
                        activo: activoVal,
                      };

                      // include password only when provided (create always provides it due to earlier check)
                      if (passwordVal && String(passwordVal).trim().length > 0) {
                        payload.password = passwordVal;
                      }

                      try {
                        if (formMode === "edit" && currentRecord && currentRecord.id) {
                          // Do not send 'usuario' when editing to avoid changing the login
                          await apiService.updateUsuario(currentRecord.id, payload);
                          // refresh usuarios list
                          try {
                            const resp = await apiService.getUsuarios();
                            const normalize = (r: any) => (r && r.data ? r.data : r || []);
                            const raw = normalize(resp) || [];
                            const mapped = (raw || []).map((u: any) => ({
                              ...u,
                              nivelAcceso: u.nivel_acceso ?? u.nivelAcceso ?? 4,
                            }));
                            setUsuarios(mapped);
                          } catch (refreshErr) {
                            // ignore
                          }
                          setShowForm((s) => ({ ...s, usuarios: false }));
                          setFormMode("create");
                          showNotification("success", "Usuario actualizado correctamente", "Proceso Completado");
                        } else {
                          // on create we need the 'usuario' login from the input
                          const fullPayload = {
                            ...payload,
                            usuario: (document.getElementById("usuarioLogin") as HTMLInputElement).value,
                          };
                          await handleCreate("usuarios", fullPayload);
                        }
                      } catch (err) {
                        const body = (err as any)?.body ?? null;
                        if (body && body.errors) {
                          const first = Object.keys(body.errors)[0];
                          const msg = Array.isArray(body.errors[first]) ? body.errors[first].join(', ') : String(body.errors[first]);
                          showNotification('error', msg, 'Error al guardar');
                        } else {
                          showNotification("error", "Error al guardar el usuario");
                        }
                      }
                    }}
                  >
                    <Save className="mr-2 h-4 w-4" /> Guardar Usuario
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
