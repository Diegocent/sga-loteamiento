export type TabName = "fracciones" | "lotes" | "clientes" | "vendedores" | "cobradores" | "comisiones" | "usuarios";

export type FormMode = "view" | "edit" | "create";

export interface CatalogosState {
  fracciones: any[];
  lotes: any[];
  clientes: any[];
  paises: any[];
  vendedores: any[];
  cobradores: any[];
  comisiones: any[];
  usuarios: any[];
}

export interface CatalogosLoading {
  fracciones: boolean;
  lotes: boolean;
  clientes: boolean;
  vendedores: boolean;
  cobradores: boolean;
  comisiones: boolean;
  usuarios: boolean;
}

export interface CatalogosErrors {
  fracciones: string | null;
  lotes: string | null;
  clientes: string | null;
  vendedores: string | null;
  cobradores: string | null;
  comisiones: string | null;
  usuarios: string | null;
}

export interface ShowFormState {
  fracciones: boolean;
  lotes: boolean;
  clientes: boolean;
  vendedores: boolean;
  cobradores: boolean;
  comisiones: boolean;
  usuarios: boolean;
}

export interface CatalogosContextValue {
  // State
  activeTab: TabName;
  setActiveTab: (tab: TabName) => void;
  showForm: ShowFormState;
  setShowForm: (value: ShowFormState | ((prev: ShowFormState) => ShowFormState)) => void;
  fracciones: any[];
  setFracciones: (value: any[] | ((prev: any[]) => any[])) => void;
  lotes: any[];
  setLotes: (value: any[] | ((prev: any[]) => any[])) => void;
  clientes: any[];
  setClientes: (value: any[] | ((prev: any[]) => any[])) => void;
  paises: any[];
  setPaises: (value: any[] | ((prev: any[]) => any[])) => void;
  vendedores: any[];
  setVendedores: (value: any[] | ((prev: any[]) => any[])) => void;
  cobradores: any[];
  setCobradores: (value: any[] | ((prev: any[]) => any[])) => void;
  comisiones: any[];
  setComisiones: (value: any[] | ((prev: any[]) => any[])) => void;
  usuarios: any[];
  setUsuarios: (value: any[] | ((prev: any[]) => any[])) => void;
  loading: CatalogosLoading;
  setLoading: (value: CatalogosLoading | ((prev: CatalogosLoading) => CatalogosLoading)) => void;
  error: CatalogosErrors;
  setError: (value: CatalogosErrors | ((prev: CatalogosErrors) => CatalogosErrors)) => void;
  
  // Dialog state
  dialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
  dialogMode: "view" | "edit";
  setDialogMode: (mode: "view" | "edit") => void;
  dialogTab: TabName | null;
  setDialogTab: (tab: TabName | null) => void;
  currentRecord: any;
  setCurrentRecord: (record: any) => void;
  formData: Record<string, any>;
  setFormData: (value: Record<string, any> | ((prev: Record<string, any>) => Record<string, any>)) => void;
  formMode: FormMode;
  setFormMode: (mode: FormMode) => void;
  
  // Confirmation modals
  deleteConfirmOpen: boolean;
  setDeleteConfirmOpen: (open: boolean) => void;
  updateConfirmOpen: boolean;
  setUpdateConfirmOpen: (open: boolean) => void;
  createConfirmOpen: boolean;
  setCreateConfirmOpen: (open: boolean) => void;
  confirmCreate: () => Promise<void>;
  cancelCreate: () => void;
  deleteTarget: { tab?: string; id?: number | null; row?: any };
  setDeleteTarget: (target: { tab?: string; id?: number | null; row?: any }) => void;
  updateTarget: { tab?: string; payload?: any; recordId?: number };
  setUpdateTarget: (target: { tab?: string; payload?: any; recordId?: number }) => void;
  
  // Notification
  notification: { type: "success" | "error" | null; title?: string; message: string };
  showNotification: (type: "success" | "error", message?: string, title?: string) => void;
  
  // Actions
  openView: (tab: TabName, row: any) => void;
  openEdit: (tab: TabName, row: any) => void;
  handleAgregar: (tab: TabName) => void;
  handleCancelar: (tab: TabName) => void;
  handleDelete: (tab: TabName, id: number) => Promise<void>;
  handleCreate: (tab: TabName, payload: any) => Promise<void>;
  confirmUpdate: () => Promise<void>;
  confirmDelete: () => Promise<void>;
  handleDialogSave: () => void;
  handleDialogDelete: () => void;
  handleDialogChange: (key: string, value: any) => void;
  closeDialog: () => void;
  
  // Helper functions
  getValue: (id: string) => string;
  populateFormFields: (tab: TabName, row: any, mode: "view" | "edit") => void;
  getColumnsFor: (tab: TabName, baseColumns: any[]) => any[];
  getLotesColumnsFor: (baseColumns: any[]) => any[];
  
  // Controlled state for specific tabs
  fraccionDepartamento: string;
  setFraccionDepartamento: (value: string) => void;
  fraccionDistrito: string;
  setFraccionDistrito: (value: string) => void;
  distritoOptions: string[];
  setDistritoOptions: (options: string[]) => void;
  loteDraft: Record<string, any>;
  setLoteDraft: (value: Record<string, any> | ((prev: Record<string, any>) => Record<string, any>)) => void;
  clientePais: string;
  setClientePais: (value: string) => void;
  clienteEstadoCivil: string;
  setClienteEstadoCivil: (value: string) => void;
  clienteSexo: string;
  setClienteSexo: (value: string) => void;
  clienteCodigo: string;
  setClienteCodigo: (value: string) => void;
  vendedorCodigo: string;
  setVendedorCodigo: (value: string) => void;
  cobradorCodigo: string;
  setCobradorCodigo: (value: string) => void;
  comisionCodigo: string;
  setComisionCodigo: (value: string) => void;
  usuarioCodigo: string;
  setUsuarioCodigo: (value: string) => void;
  usuarioNivelAcceso: string;
  setUsuarioNivelAcceso: (value: string) => void;
  usuarioActivo: boolean;
  setUsuarioActivo: (value: boolean) => void;
  fraccionPorAdministracion: boolean;
  setFraccionPorAdministracion: (value: boolean) => void;
  fraccionPorVenta: boolean;
  setFraccionPorVenta: (value: boolean) => void;
}

