import { useState, useEffect, useRef } from "react";
import { UserCancelledAction } from "@/lib/userCancelled";
import { Button } from "@/components/ui/button";
import { Eye, Edit, Trash2 } from "lucide-react";
import { apiService } from "@/services/api";
import { DISTRITOS_POR_DEPARTAMENTO, DEPARTAMENTOS_LIST } from "./constants";
import type { TabName, FormMode, CatalogosContextValue } from "./types";
import { asLotesArrayFromApi, mapLotesFromApi } from "./lotesCatalogMap";

export { asLotesArrayFromApi, mapLotesFromApi } from "./lotesCatalogMap";

export function useCatalogos(): CatalogosContextValue {
  const [activeTab, setActiveTab] = useState<TabName>("fracciones");
  const [showForm, setShowForm] = useState<{ [key: string]: boolean }>({
    fracciones: false,
    lotes: false,
    clientes: false,
    vendedores: false,
    cobradores: false,
    comisiones: false,
    usuarios: false,
  });

  // Data loaded from backend
  const [fracciones, setFracciones] = useState<any[]>([]);
  const [lotes, setLotes] = useState<any[]>([]);
  const [clientes, setClientes] = useState<any[]>([]);
  const [paises, setPaises] = useState<any[]>([]);
  const [vendedores, setVendedores] = useState<any[]>([]);
  const [cobradores, setCobradores] = useState<any[]>([]);
  const [comisiones, setComisiones] = useState<any[]>([]);
  const [usuarios, setUsuarios] = useState<any[]>([]);

  const [loading, setLoading] = useState({
    fracciones: false,
    lotes: false,
    clientes: false,
    vendedores: false,
    cobradores: false,
    comisiones: false,
    usuarios: false,
  });

  const [error, setError] = useState<{ [k: string]: string | null }>({
    fracciones: null,
    lotes: null,
    clientes: null,
    vendedores: null,
    cobradores: null,
    comisiones: null,
    usuarios: null,
  });

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"view" | "edit">("view");
  const [dialogTab, setDialogTab] = useState<TabName | null>(null);
  const [currentRecord, setCurrentRecord] = useState<any>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  
  // Controlled state for specific tabs
  const [fraccionDepartamento, setFraccionDepartamento] = useState<string>("");
  const [fraccionDistrito, setFraccionDistrito] = useState<string>("");
  const [distritoOptions, setDistritoOptions] = useState<string[]>([]);
  const [clientePais, setClientePais] = useState<string>("");
  const [clienteEstadoCivil, setClienteEstadoCivil] = useState<string>("");
  const [clienteSexo, setClienteSexo] = useState<string>("");
  const [clienteCodigo, setClienteCodigo] = useState<string>("");
  const [vendedorCodigo, setVendedorCodigo] = useState<string>("");
  const [cobradorCodigo, setCobradorCodigo] = useState<string>("");
  const [comisionCodigo, setComisionCodigo] = useState<string>("");
  const [usuarioCodigo, setUsuarioCodigo] = useState<string>("");
  const [usuarioNivelAcceso, setUsuarioNivelAcceso] = useState<string>("4");
  const [usuarioActivo, setUsuarioActivo] = useState<boolean>(true);
  const [fraccionPorAdministracion, setFraccionPorAdministracion] = useState<boolean>(false);
  const [fraccionPorVenta, setFraccionPorVenta] = useState<boolean>(false);
  const [loteDraft, setLoteDraft] = useState<Record<string, any>>({});
  const [formMode, setFormMode] = useState<FormMode>("create");

  // Confirmation modals
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [updateConfirmOpen, setUpdateConfirmOpen] = useState(false);
  const [createConfirmOpen, setCreateConfirmOpen] = useState(false);
  const createPendingRef = useRef<{
    tab: TabName;
    payload: any;
    resolve: () => void;
    reject: (e: unknown) => void;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    tab?: string;
    id?: number | null;
    row?: any;
  }>({});
  const [updateTarget, setUpdateTarget] = useState<{
    tab?: string;
    payload?: any;
    recordId?: number;
  }>({});

  // Notification state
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

  // Helper para obtener valores - mantenido por compatibilidad pero los tabs ya no lo usan
  const getValue = (id: string) => {
    // Esta función ya no debería usarse, los tabs manejan sus propios estados
    return "";
  };

  // Función para establecer estados React cuando se ve/edita un registro
  // Los inputs ahora son controlados por cada Tab via useEffect
  // Esta función solo establece estados React que los tabs necesitan
  const populateFormFields = (
    tab: TabName,
    record: any,
    _mode: "view" | "edit" | "create"
  ) => {
    if (!record) return;

    switch (tab) {
      case "fracciones": {
        // Establecer estados React para Selects controlados
        try {
          const depVal = (record.departamento || "") as string;
          const depKey = Object.keys(DISTRITOS_POR_DEPARTAMENTO).find((k) => k.toLowerCase() === String(depVal).trim().toLowerCase());
          const options = depKey ? DISTRITOS_POR_DEPARTAMENTO[depKey] : [];
          setDistritoOptions(options);
          setFraccionDistrito(record.distrito ?? "");
          setFraccionDepartamento(record.departamento ?? "");
        } catch (e) {
          setFraccionDistrito(record.distrito ?? "");
          setFraccionDepartamento(record.departamento ?? "");
        }
        const porAdminVal = record.comision_administracion ?? record.comisionAdministracion ?? false;
        const porVentaVal = record.comision_venta ?? record.comisionVenta ?? false;
        setFraccionPorAdministracion(Boolean(porAdminVal));
        setFraccionPorVenta(Boolean(porVentaVal));
        break;
      }
      case "lotes": {
        // Lotes se maneja completamente con loteDraft
        break;
      }
      case "clientes": {
        setClienteCodigo(record.codigo ?? record.id ?? "");
        setClientePais(record.pais ?? "");
        setClienteEstadoCivil(record.estado_civil ?? "");
        setClienteSexo(record.sexo ?? "");
        break;
      }
      case "vendedores": {
        setVendedorCodigo(record.codigo ?? record.id ?? "");
        break;
      }
      case "cobradores": {
        setCobradorCodigo(record.codigo ?? record.id ?? "");
        break;
      }
      case "comisiones": {
        setComisionCodigo(record.codigo ?? "");
        break;
      }
      case "usuarios": {
        try {
          setUsuarioCodigo(String(record.id ?? ""));
        } catch (e) {
          setUsuarioCodigo("");
        }
        try {
          setUsuarioNivelAcceso(String(record.nivel_acceso ?? record.nivelAcceso ?? 4));
        } catch (e) {
          setUsuarioNivelAcceso("4");
        }
        try {
          setUsuarioActivo(Boolean(record.activo ?? true));
        } catch (e) {
          setUsuarioActivo(true);
        }
        break;
      }
    }
  };

  // Actions
  const openView = (tab: TabName, row: any) => {
    setCurrentRecord(row);
    setFormMode("view");
    setShowForm((s) => ({ ...s, [tab]: true }));
    if (tab === "lotes") {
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
    setTimeout(() => populateFormFields(tab, row, "view"), 50);
  };

  const openEdit = (tab: TabName, row: any) => {
    setCurrentRecord(row);
    setFormMode("edit");
    setShowForm((s) => ({ ...s, [tab]: true }));
    if (tab === "lotes") {
      let estadoNormalizado = row.estado ?? "";
      if (estadoNormalizado) {
        const estadoLower = estadoNormalizado.toLowerCase();
        if (estadoLower === "libre") estadoNormalizado = "libre";
        else if (estadoLower === "vendido") estadoNormalizado = "vendido";
        else if (estadoLower === "finalizado") estadoNormalizado = "finalizado";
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
    setUpdateConfirmOpen(true);
  };

  const confirmUpdate = async () => {
    setUpdateConfirmOpen(false);
    try {
      if (dialogTab && currentRecord) {
        const id = currentRecord.id;
        switch (dialogTab) {
          case "fracciones": {
            const payloadFraccion = {
              ...formData,
              departamento: formData.departamento ?? fraccionDepartamento ?? getValue("departamento"),
              distrito: formData.distrito ?? fraccionDistrito ?? getValue("distrito"),
            };
            await apiService.updateFraccion(id, payloadFraccion);
            setFracciones((s) => s.map((r) => (r.id === id ? { ...r, ...payloadFraccion } : r)));
            break;
          }
          case "lotes":
            await apiService.updateLote(id, formData);
            setLotes((s) => s.map((r) => (r.id === id ? { ...r, ...formData } : r)));
            break;
          case "clientes":
            await apiService.updateCliente(id, formData);
            setClientes((s) => s.map((r) => (r.id === id ? { ...r, ...formData } : r)));
            break;
          case "vendedores":
            await apiService.updateVendedor(id, formData);
            setVendedores((s) => s.map((r) => (r.id === id ? { ...r, ...formData } : r)));
            break;
          case "cobradores":
            await apiService.updateCobrador(id, formData);
            setCobradores((s) => s.map((r) => (r.id === id ? { ...r, ...formData } : r)));
            break;
          case "comisiones":
            await apiService.updateTipoComision(id, formData);
            setComisiones((s) => s.map((r) => (r.id === id ? { ...r, ...formData } : r)));
            break;
          case "usuarios":
            await apiService.updateUsuario(id, formData);
            setUsuarios((s) => s.map((r) => (r.id === id ? { ...r, ...formData } : r)));
            break;
        }
        closeDialog();
        showNotification("success", "Registro actualizado correctamente");
      } else {
        const updateFn = (window as any).__pendingUpdateFn;
        if (updateFn) {
          await updateFn();
          (window as any).__pendingUpdateFn = null;
          (window as any).__pendingCreateFn = null;
        }
      }
    } catch (err) {
      const msg = err && (err as any).message ? (err as any).message : String(err);
      showNotification("error", `Error al actualizar: ${msg}`);
    }
  };

  const handleDialogDelete = async () => {
    if (!dialogTab || !currentRecord) return;
    setDeleteTarget({ tab: dialogTab, id: currentRecord.id, row: currentRecord });
    setDeleteConfirmOpen(true);
  };

  const openDeleteConfirm = (tab: TabName, rowOrId: any) => {
    const id = rowOrId?.id ?? rowOrId ?? null;
    setDeleteTarget({ tab, id, row: rowOrId });
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = async () => {
    const tab = deleteTarget.tab as TabName;
    const id = deleteTarget.id;
    if (!tab || !id) {
      setDeleteConfirmOpen(false);
      return;
    }
    setDeleteConfirmOpen(false);
    try {
      await handleDelete(tab, id as number);
      if (dialogOpen && currentRecord && currentRecord.id === id) {
        closeDialog();
      }
      const normalizeResp = (r: any) => (r && r.data ? r.data : r || []);
      switch (tab) {
        case "fracciones": {
          const resp = await apiService.getFracciones();
          setFracciones(normalizeResp(resp));
          break;
        }
        case "lotes": {
          const resp = await apiService.getLotes();
          setLotes(mapLotesFromApi(asLotesArrayFromApi(resp)));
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
        case "cobradores": {
          const resp = await apiService.getCobradores();
          setCobradores(normalizeResp(resp));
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
            codigo: u.codigo != null ? String(u.codigo) : (u.usuario ?? String(u.id ?? "")),
            nivelAcceso: u.nivel_acceso ?? u.nivelAcceso ?? 4,
          }));
          setUsuarios(mapped);
          break;
        }
      }
      // Solo mostrar éxito si llegamos aquí sin errores
      showNotification("success", "Registro eliminado correctamente");
    } catch (err) {
      // Si hay un error, NO recargar la lista ni mostrar éxito
      const msg = err && (err as any).message ? (err as any).message : String(err);
      console.error('[confirmDelete] Error al eliminar:', err);
      showNotification("error", `Error al eliminar: ${msg}`);
    } finally {
      setDeleteTarget({});
    }
  };

  const handleAgregar = (tab: TabName) => {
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

  const handleCancelar = (tab: TabName) => {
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
    if (tab === "vendedores") {
      setVendedorCodigo("");
    }
    if (tab === "cobradores") {
      setCobradorCodigo("");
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

  const handleDelete = async (tab: TabName, id: number) => {
    // Esta función solo hace la llamada al API, los errores se propagan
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
      case "cobradores":
        await apiService.deleteCobrador(id);
        setCobradores((s) => s.filter((r) => r.id !== id));
        break;
      case "comisiones":
        await apiService.deleteTipoComision(id);
        setComisiones((s) => s.filter((r) => r.id !== id));
        break;
      case "usuarios":
        await apiService.deleteUsuario(id);
        // No actualizar el estado aquí, se actualizará en confirmDelete después de recargar
        break;
    }
  };

  /** Alta en API tras confirmar en diálogo */
  const executeCreate = async (tab: TabName, payload: any) => {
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
        case "cobradores":
          created = await apiService.createCobrador(payload);
          break;
        case "comisiones":
          created = await apiService.createTipoComision(payload);
          break;
        case "usuarios":
          created = await apiService.createUsuario(payload);
          break;
      }

      const normalizeResp = (r: any) => (r && r.data ? r.data : r || []);

      try {
        switch (tab) {
          case "fracciones": {
            const resp = await apiService.getFracciones();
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
            setLotes(mapLotesFromApi(asLotesArrayFromApi(resp)));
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
          case "cobradores": {
            const resp = await apiService.getCobradores();
            const raw = normalizeResp(resp) || [];
            const mapped = raw.map((c: any) => ({
              ...c,
              codigo: c.codigo != null ? String(c.codigo) : String(c.id ?? ""),
              ci: c.cedula ?? c.ci ?? "",
              telefono: c.telefono ?? c.telefono_movil ?? c.telefono_particular ?? "",
            }));
            setCobradores(mapped);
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
        setShowForm((s) => ({ ...s, [tab]: false }));
        showNotification("success", "El registro se inserto con exito", "Proceso Completado");
      } catch (refreshErr) {
        setShowForm((s) => ({ ...s, [tab]: false }));
        showNotification("success", "El registro se inserto con exito");
      }
    } catch (err: any) {
      const body = err && err.body ? err.body : null;
      if (body && body.errors) {
        const errorFields = Object.keys(body.errors);
        const errorMessages: string[] = [];
        errorFields.forEach((field) => {
          const fieldMsg = body.errors[field];
          const message = Array.isArray(fieldMsg) ? fieldMsg.join(", ") : String(fieldMsg);
          errorMessages.push(message);
        });
        const message = errorMessages.join("; ");
        showNotification("error", message, "Error al insertar");
      } else if (body && body.error) {
        showNotification("error", String(body.error), "Error al insertar");
      } else {
        const msg = err && err.message ? err.message : String(err);
        showNotification("error", `Error al insertar: ${msg}`, "Error al insertar");
      }
    }
  };

  const handleCreate = async (tab: TabName, payload: any) => {
    await new Promise<void>((resolve, reject) => {
      createPendingRef.current = { tab, payload, resolve, reject };
      setCreateConfirmOpen(true);
    });
  };

  const confirmCreate = async () => {
    const pending = createPendingRef.current;
    if (!pending) {
      setCreateConfirmOpen(false);
      return;
    }
    const { tab, payload, resolve, reject } = pending;
    createPendingRef.current = null;
    setCreateConfirmOpen(false);
    try {
      await executeCreate(tab, payload);
      resolve();
    } catch (e) {
      reject(e);
    }
  };

  const cancelCreate = () => {
    setCreateConfirmOpen(false);
    const pending = createPendingRef.current;
    createPendingRef.current = null;
    if (pending) {
      pending.reject(new UserCancelledAction());
    }
  };

  // Load data on mount
  useEffect(() => {
    let mounted = true;
    const normalize = (r: any) => (r && r.data ? r.data : r || []);

    const loadFracciones = async () => {
      setLoading((s) => ({ ...s, fracciones: true }));
      try {
        const resp = await apiService.getFracciones();
        if (!mounted) return;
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
        setLotes(mapLotesFromApi(asLotesArrayFromApi(resp)));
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
          ci: c.cedula ?? c.ci ?? "",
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
        const raw = resp && (resp.data || resp) ? resp.data || resp : resp || [];
        setPaises(raw);
      } catch (_err: any) {
        // Ignorar error al cargar paises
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
          telefono: v.telefono ?? v.telefono_movil ?? v.telefono_particular ?? "",
        }));
        setVendedores(mapped);
        setError((s) => ({ ...s, vendedores: null }));
      } catch (err: any) {
        setError((s) => ({ ...s, vendedores: String(err) }));
      } finally {
        setLoading((s) => ({ ...s, vendedores: false }));
      }
    };

    const loadCobradores = async () => {
      setLoading((s) => ({ ...s, cobradores: true }));
      try {
        const resp = await apiService.getCobradores();
        if (!mounted) return;
        const raw = normalize(resp) || [];
        const mapped = raw.map((c: any) => ({
          ...c,
          codigo: c.codigo != null ? String(c.codigo) : String(c.id ?? ""),
          ci: c.cedula ?? c.ci ?? "",
          telefono: c.telefono ?? c.telefono_movil ?? c.telefono_particular ?? "",
        }));
        setCobradores(mapped);
        setError((s) => ({ ...s, cobradores: null }));
      } catch (err: any) {
        setError((s) => ({ ...s, cobradores: String(err) }));
      } finally {
        setLoading((s) => ({ ...s, cobradores: false }));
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
      loadCobradores(),
      loadComisiones(),
      loadUsuarios(),
      loadPaises(),
    ]);

    return () => {
      mounted = false;
    };
  }, []);

  // Refresh tab data when switching tabs
  useEffect(() => {
    const normalize = (r: any) => (r && r.data ? r.data : r || []);

    const refreshTab = async (tab: TabName) => {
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
            setLotes(mapLotesFromApi(asLotesArrayFromApi(resp)));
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

  // Helper to attach action handlers to columns
  const getColumnsFor = (tab: TabName, base: any[], permisos?: {
    listar?: boolean;
    agregar?: boolean;
    ver?: boolean;
    editar?: boolean;
    eliminar?: boolean;
  }) => {
    const puedeVer = permisos?.ver !== false;
    const puedeEditar = permisos?.editar !== false;
    const puedeEliminar = permisos?.eliminar !== false;
    
    return base.map((col) => {
      if (col.field === "actions") {
        return {
          ...col,
          renderCell: (params: any) => {
            const row = params?.row ?? params;
            const hasAnyAction = puedeVer || puedeEditar || puedeEliminar;
            
            if (!hasAnyAction) {
              return null;
            }
            
            return (
              <div className="flex gap-2">
                {puedeVer && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openView(tab, row)}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                )}
                {puedeEditar && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openEdit(tab, row)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                )}
                {puedeEliminar && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openDeleteConfirm(tab, row)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            );
          },
        };
      }
      return col;
    });
  };

  // Helper to get lotes columns with fracciones dependency
  const getLotesColumnsFor = (base: any[]) => {
    return getColumnsFor("lotes", base);
  };

  return {
    // State
    activeTab,
    setActiveTab,
    showForm,
    setShowForm,
    fracciones,
    setFracciones,
    lotes,
    setLotes,
    clientes,
    setClientes,
    paises,
    setPaises,
    vendedores,
    setVendedores,
    cobradores,
    setCobradores,
    comisiones,
    setComisiones,
    usuarios,
    setUsuarios,
    loading,
    setLoading,
    error,
    setError,
    dialogOpen,
    setDialogOpen,
    dialogMode,
    setDialogMode,
    dialogTab,
    setDialogTab,
    currentRecord,
    setCurrentRecord,
    formData,
    setFormData,
    formMode,
    setFormMode,
    fraccionDepartamento,
    setFraccionDepartamento,
    fraccionDistrito,
    setFraccionDistrito,
    distritoOptions,
    setDistritoOptions,
    clientePais,
    setClientePais,
    clienteEstadoCivil,
    setClienteEstadoCivil,
    clienteSexo,
    setClienteSexo,
    clienteCodigo,
    setClienteCodigo,
    vendedorCodigo,
    setVendedorCodigo,
    cobradorCodigo,
    setCobradorCodigo,
    comisionCodigo,
    setComisionCodigo,
    usuarioCodigo,
    setUsuarioCodigo,
    usuarioNivelAcceso,
    setUsuarioNivelAcceso,
    usuarioActivo,
    setUsuarioActivo,
    fraccionPorAdministracion,
    setFraccionPorAdministracion,
    fraccionPorVenta,
    setFraccionPorVenta,
    loteDraft,
    setLoteDraft,
    deleteConfirmOpen,
    setDeleteConfirmOpen,
    updateConfirmOpen,
    setUpdateConfirmOpen,
    createConfirmOpen,
    setCreateConfirmOpen,
    confirmCreate,
    cancelCreate,
    deleteTarget,
    setDeleteTarget,
    updateTarget,
    setUpdateTarget,
    notification,
    showNotification,
    // Actions
    openView,
    openEdit,
    handleAgregar,
    handleCancelar,
    handleDelete,
    handleCreate,
    confirmUpdate,
    confirmDelete,
    handleDialogSave,
    handleDialogDelete,
    handleDialogChange,
    closeDialog,
    // Helpers
    getValue,
    populateFormFields,
    getColumnsFor,
    getLotesColumnsFor,
  };
}

