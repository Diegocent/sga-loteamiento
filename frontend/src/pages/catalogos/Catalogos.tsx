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
import { Save, Plus, Trash2, Eye, Edit } from "lucide-react";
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

export const mockClientes = [
  {
    id: 1,
    codigo: "CLI-001",
    nombre: "Juan",
    apellido: "Pérez",
    ci: "1.234.567",
    telefono: "0981-123456",
  },
  {
    id: 2,
    codigo: "CLI-002",
    nombre: "María",
    apellido: "González",
    ci: "2.345.678",
    telefono: "0982-234567",
  },
  {
    id: 3,
    codigo: "CLI-003",
    nombre: "Carlos",
    apellido: "Rodríguez",
    ci: "3.456.789",
    telefono: "0983-345678",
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

export const mockVendedores = [
  {
    id: 1,
    codigo: "VEN-001",
    nombre: "Pedro Martínez",
    ci: "4.567.890",
    telefono: "0984-456789",
    activo: true,
  },
  {
    id: 2,
    codigo: "VEN-002",
    nombre: "Ana López",
    ci: "5.678.901",
    telefono: "0985-567890",
    activo: true,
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
  // Draft state for the Lote form so values persist while the form is open
  const [loteDraft, setLoteDraft] = useState<Record<string, any>>({});

  const openView = (tab: string, row: any) => {
    setDialogTab(tab);
    setDialogMode("view");
    setCurrentRecord(row);
    setFormData(row || {});
    setDialogOpen(true);
  };

  const openEdit = (tab: string, row: any) => {
    setDialogTab(tab);
    setDialogMode("edit");
    setCurrentRecord(row);
    setFormData(row ? { ...row } : {});
    setDialogOpen(true);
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
        case "fracciones":
          await apiService.updateFraccion(id, formData);
          setFracciones((s) =>
            s.map((r) => (r.id === id ? { ...r, ...formData } : r))
          );
          break;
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
      console.error("Save error", err);
    }
  };

  const handleDialogDelete = async () => {
    if (!dialogTab || !currentRecord) return;
    const ok = window.confirm("¿Estás seguro que desea eliminar el registro?");
    if (!ok) return;
    try {
      await handleDelete(dialogTab, currentRecord.id);
      closeDialog();
    } catch (err) {
      console.error("Delete from dialog error", err);
    }
  };

  // Safe DOM helpers to avoid reading .value of null elements
  const getEl = (id: string) => document.getElementById(id) as any | null;
  const getValue = (id: string) => {
    const el = getEl(id);
    if (!el) return "";
    // inputs/selects/textarea
    if ("value" in el) return (el as any).value;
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
        try {
          // eslint-disable-next-line no-console
          console.log("[Catalogos] raw fracciones from API:", raw.slice(0, 10));
        } catch (e) {}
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
    setShowForm({ ...showForm, [tab]: true });
  };

  const handleCancelar = (tab: string) => {
    // Clear draft for lotes when cancelling the create flow so next time it's fresh
    if (tab === "lotes") {
      setLoteDraft({} as any);
    }
    setShowForm({ ...showForm, [tab]: false });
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
      console.error("Delete error", err);
    }
  };

  const handleCreate = async (tab: string, payload: any) => {
    try {
      let created: any = null;
      switch (tab) {
        case "fracciones":
          created = await apiService.createFraccion(payload);
          setFracciones((s) => [created, ...s]);
          break;
        case "lotes":
          created = await apiService.createLote(payload);
          setLotes((s) => [created, ...s]);
          break;
        case "clientes":
          created = await apiService.createCliente(payload);
          setClientes((s) => [created, ...s]);
          break;
        case "vendedores":
          created = await apiService.createVendedor(payload);
          setVendedores((s) => [created, ...s]);
          break;
        case "comisiones":
          created = await apiService.createTipoComision(payload);
          setComisiones((s) => [created, ...s]);
          break;
        case "usuarios":
          created = await apiService.createUsuario(payload);
          setUsuarios((s) => [created, ...s]);
          break;
      }
      setShowForm((s) => ({ ...s, [tab]: false }));
    } catch (err) {
      console.error("Create error", err);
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

      const payload: any = {
        fraccion_id: fraccion_id_val,
        manzana: loteDraft.manzana || "",
        numero: loteDraft.numero || "",
        cuenta_catastral:
          loteDraft.cuenta_catastral || loteDraft.cuentaCatastral || "",
        precio: Number(loteDraft.precio || 0),
        estado: loteDraft.estado || "",
        notas: loteDraft.notas || "",
        frente: Number(loteDraft.frente || 0),
        fondo: Number(loteDraft.fondo || 0),
        superficie: Number(loteDraft.superficie || 0),
        lindero_norte: loteDraft.lindero_norte || loteDraft.linderoNorte || "",
        lindero_sur: loteDraft.lindero_sur || loteDraft.linderoSur || "",
        lindero_este: loteDraft.lindero_este || loteDraft.linderoEste || "",
        lindero_oeste: loteDraft.lindero_oeste || loteDraft.linderoOeste || "",
      };

      await handleCreate("lotes", payload);
      // reset draft after successful create
      setLoteDraft({});
    } catch (err) {
      console.error("Save lote error", err);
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
                  onClick={() => {
                    const ok = window.confirm(
                      "¿Estás seguro que desea eliminar el registro?"
                    );
                    if (!ok) return;
                    handleDelete(tab, row.id);
                  }}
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
                      <Label htmlFor="distrito">Distrito</Label>
                      <Input id="distrito" placeholder="Asunción" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="departamento">Departamento</Label>
                      <Select>
                        <SelectTrigger id="departamento">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="central">Central</SelectItem>
                          <SelectItem value="asuncion">Asunción</SelectItem>
                          <SelectItem value="cordillera">Cordillera</SelectItem>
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
                      <Checkbox id="porAdministracion" />
                      <Label htmlFor="porAdministracion">
                        Por Administración
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox id="porVenta" />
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
                      distrito: (
                        document.getElementById("distrito") as HTMLInputElement
                      ).value,
                      departamento: (
                        document.getElementById(
                          "departamento"
                        ) as HTMLInputElement
                      ).value,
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
                      comision_administracion: (
                        document.getElementById(
                          "porAdministracion"
                        ) as HTMLInputElement
                      ).checked,
                      comision_venta: (
                        document.getElementById("porVenta") as HTMLInputElement
                      ).checked,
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
                              return {
                                ...s,
                                frente: newFrente,
                                superficie: Number(
                                  (frenteVal * fondoVal).toFixed(2)
                                ),
                              };
                            });
                          }}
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
                              return {
                                ...s,
                                fondo: newFondo,
                                superficie: Number(
                                  (frenteVal * fondoVal).toFixed(2)
                                ),
                              };
                            });
                          }}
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
                          onChange={(e) =>
                            setLoteDraft((s) => ({
                              ...s,
                              ladoA: e.target.value,
                            }))
                          }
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
                          onChange={(e) =>
                            setLoteDraft((s) => ({
                              ...s,
                              ladoB: e.target.value,
                            }))
                          }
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
                        />
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h4 className="font-medium">Linderos</h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="linderoNorte">Norte</Label>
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
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="linderoSur">Sur</Label>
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
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="linderoEste">Este</Label>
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
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="linderoOeste">Oeste</Label>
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
                  <Button onClick={saveLote}>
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
                      <Label htmlFor="nombreCliente">Nombre *</Label>
                      <Input id="nombreCliente" placeholder="Juan" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="apellidoCliente">Apellido *</Label>
                      <Input id="apellidoCliente" placeholder="Pérez" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm text-muted-foreground">
                        Código cliente
                      </Label>
                      <div className="text-sm text-muted-foreground">
                        Se generará automáticamente al guardar
                      </div>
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
                      <Select>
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
                      <Select>
                        <SelectTrigger id="estadoCivil">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="soltero">Soltero/a</SelectItem>
                          <SelectItem value="casado">Casado/a</SelectItem>
                          <SelectItem value="divorciado">
                            Divorciado/a
                          </SelectItem>
                          <SelectItem value="viudo">Viudo/a</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="sexoCliente">Sexo</Label>
                      <Select>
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
                  onClick={() => {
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
                      pais: (
                        document.getElementById(
                          "paisCliente"
                        ) as HTMLSelectElement
                      ).value,
                      estado_civil: (
                        document.getElementById(
                          "estadoCivil"
                        ) as HTMLSelectElement
                      ).value,
                      sexo: (
                        document.getElementById(
                          "sexoCliente"
                        ) as HTMLSelectElement
                      ).value,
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
                    handleCreate("clientes", payload);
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
                      disabled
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
                    onClick={() => {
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
                      handleCreate("vendedores", payload);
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
                    <Input id="codigoPlan" placeholder="PLAN-001" />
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
                    onClick={() => {
                      const payload = {
                        codigo: (
                          document.getElementById(
                            "codigoPlan"
                          ) as HTMLInputElement
                        ).value,
                        descripcion: (
                          document.getElementById(
                            "descripcionPlan"
                          ) as HTMLInputElement
                        ).value,
                        porcentaje: Number(
                          (
                            document.getElementById(
                              "porcentajePlan"
                            ) as HTMLInputElement
                          ).value || 0
                        ),
                        cuotas: (
                          document.getElementById(
                            "cuotasPlan"
                          ) as HTMLInputElement
                        ).value,
                        vigente: (
                          document.getElementById(
                            "planVigente"
                          ) as HTMLInputElement
                        ).checked,
                        fecha_desde:
                          (
                            document.getElementById(
                              "fechaDesde"
                            ) as HTMLInputElement
                          ).value || null,
                      };
                      handleCreate("comisiones", payload);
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
                <div className="grid grid-cols-2 gap-4">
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
                    <Select>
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
                  <Checkbox id="usuarioActivo" defaultChecked />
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
                    onClick={() => {
                      const payload = {
                        usuario: (
                          document.getElementById(
                            "usuarioLogin"
                          ) as HTMLInputElement
                        ).value,
                        nombre: (
                          document.getElementById(
                            "nombreUsuario"
                          ) as HTMLInputElement
                        ).value,
                        iniciales: (
                          document.getElementById(
                            "inicialesUsuario"
                          ) as HTMLInputElement
                        ).value,
                        nivel_acceso: Number(
                          (
                            document.getElementById(
                              "nivelAcceso"
                            ) as HTMLSelectElement
                          ).value || 4
                        ),
                        password: (
                          document.getElementById(
                            "passwordUsuario"
                          ) as HTMLInputElement
                        ).value,
                        activo: (
                          document.getElementById(
                            "usuarioActivo"
                          ) as HTMLInputElement
                        ).checked,
                      };
                      handleCreate("usuarios", payload);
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
