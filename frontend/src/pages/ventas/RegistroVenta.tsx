"use client";

import React, { useState, useEffect, Component, ErrorInfo } from "react";
import { useForm } from "react-hook-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { formatCurrency } from "@/lib/utils";
import { Save, X, FileText, Plus, Eye, Edit, Trash2, Search } from "lucide-react";
import { generarContratoVenta } from "@/lib/pdfGenerator";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { esGridLocale } from "@/lib/gridLocale";
import { apiService } from "@/services/api";
import { showNotification, NotificationBanner } from '@/lib/notification';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

const ventasColumns: GridColDef[] = [
  { field: "id", headerName: "ID", width: 80 },
  { field: "numero_venta", headerName: "Número Venta", width: 180, flex: 1 },
  {
    field: "fecha_display",
    headerName: "Fecha",
    width: 120,
    flex: 0.9,
    valueGetter: (params: any) => {
      const row = params?.row;
      if (!row) return "";
      return row.fecha_display || row.fecha || "";
    },
    renderCell: (params: any) => {
      try {
        // Log row to help debugging in browser console
        // eslint-disable-next-line no-console
        console.debug('DataGrid.fecha cell row:', params?.row);
      } catch (e) {}
      const val = params?.row?.fecha_display || params?.row?.fecha || params?.value || "";
      return <div>{val}</div>;
    },
  },
  {
    field: "cliente_nombre",
    headerName: "Cliente",
    width: 200,
    flex: 1.5,
    valueGetter: (params: any) => {
      const row = params?.row;
      if (!row) return "";
      return params?.value || row.cliente_nombre || `#${row.cliente_id ?? "-"}`;
    },
    renderCell: (params: any) => {
      // Debug: print the row and value so we can inspect in browser console
      try { console.debug('DataGrid.cliente cell params:', { value: params?.value, row: params?.row }); } catch (e) {}
      const val = params?.value || params?.row?.cliente_nombre || `#${params?.row?.cliente_id ?? "-"}`;
      return <div>{val}</div>;
    },
  },
  
  {
    // Force rendering reading directly from the row object to avoid params.value mismatch
    field: "precio_forced",
    headerName: "Precio",
    width: 140,
    flex: 1,
    renderCell: (params: any) => {
      const row = params?.row || {};
      try { console.debug('DataGrid.precio forced render, row.precio_display:', row.precio_display, 'row.precio:', row.precio); } catch (e) {}
      const display = row.precio_display ?? (row.precio != null ? formatCurrency(Number(row.precio)) : "");
      return <div>{display}</div>;
    },
  },
  {
    // Force rendering reading directly from the row object
    field: "precio_neto_forced",
    headerName: "Precio Neto",
    width: 140,
    flex: 1,
    renderCell: (params: any) => {
      const row = params?.row || {};
      try { console.debug('DataGrid.precio_neto forced render, row.precio_neto_display:', row.precio_neto_display, 'row.precio_neto:', row.precio_neto); } catch (e) {}
      const display = row.precio_neto_display ?? (row.precio_neto != null ? formatCurrency(Number(row.precio_neto)) : "");
      return <div>{display}</div>;
    },
  },
  { field: "forma_pago", headerName: "Forma Pago", width: 120, flex: 0.8 },
  {
    field: "vendedor_nombre",
    headerName: "Vendedor",
    width: 150,
    flex: 1,
    valueGetter: (params: any) => {
      const row = params?.row;
      if (!row) return "";
      return params?.value || row.vendedor_nombre || `#${row.vendedor_id ?? "-"}`;
    },
    renderCell: (params: any) => {
      try { console.debug('DataGrid.vendedor cell params:', { value: params?.value, row: params?.row }); } catch (e) {}
      const val = params?.value || params?.row?.vendedor_nombre || `#${params?.row?.vendedor_id ?? "-"}`;
      return <div>{val}</div>;
    },
  },
  { field: "estado", headerName: "Estado", width: 120, flex: 0.6 },
  { field: "cuotas_comision", headerName: "Cuotas Comisión", width: 120, flex: 0.6 },
  {
    field: "actions",
    headerName: "Acciones",
    width: 150,
    renderCell: (params: any) => (
      <div className="flex gap-2">
        <Button size="sm" variant="ghost" onClick={() => console.debug('view', params?.row)}>
          <Eye className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost" onClick={() => console.debug('edit', params?.row)}>
          <Edit className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost" onClick={() => console.debug('delete', params?.row)}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    ),
  },
];

class ErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean; error?: Error; info?: ErrorInfo | null }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: undefined, info: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    this.setState({ hasError: true, error, info });
    console.error('ErrorBoundary caught error:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-4 bg-red-50 border border-red-200 rounded">
          <h3 className="text-red-700 font-semibold">Error renderizando la lista de ventas</h3>
          <div className="text-sm text-red-600 mt-2">{String(this.state.error?.message)}</div>
          <pre className="text-xs mt-2 text-gray-600" style={{ whiteSpace: 'pre-wrap' }}>
            {this.state.info?.componentStack}
          </pre>
          <div className="mt-3">
            <Button onClick={() => window.location.reload()}>Recargar página</Button>
          </div>
        </div>
      );
    }
    return this.props.children as any;
  }
}

export function RegistroVenta() {
  const [showForm, setShowForm] = useState(false);
  const [ventas, setVentas] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("general");
  const [aplicarDescuento, setAplicarDescuento] = useState(false);
  const [aplicarIva, setAplicarIva] = useState(true);
  const [cobrarInteres, setCobrarInteres] = useState(false);
  const [ivasSobreIntereses, setIvasSobreIntereses] = useState(false);

  // Estados para datos del formulario
  const [fracciones, setFracciones] = useState<any[]>([]);
  const [lotes, setLotes] = useState<any[]>([]);
  const [vendedores, setVendedores] = useState<any[]>([]);
  const [planesComision, setPlanesComision] = useState<any[]>([]);
  const [fraccionSeleccionada, setFraccionSeleccionada] = useState<string>("");
  const [manzanaSeleccionada, setManzanaSeleccionada] = useState<string>("");
  const [loteSeleccionado, setLoteSeleccionado] = useState<string>("");
  const [loteData, setLoteData] = useState<any>(null);
  const [vendedorSeleccionado, setVendedorSeleccionado] = useState<string>("");
  const [planComisionSeleccionado, setPlanComisionSeleccionado] = useState<string>("");

  // Estados para cliente
  const [clientes, setClientes] = useState<any[]>([]);
  const [clienteSeleccionado, setClienteSeleccionado] = useState<any>(null);
  const [busquedaCliente, setBusquedaCliente] = useState<string>("");
  const [sugerenciasClientes, setSugerenciasClientes] = useState<any[]>([]);
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
  const [modalNuevoCliente, setModalNuevoCliente] = useState(false);
  const [paises, setPaises] = useState<any[]>([]);
  
  // Estados controlados para datos del cliente en el formulario
  const [clienteFormData, setClienteFormData] = useState({
    codigo: "",
    nombre: "",
    apellido: "",
    cedula: "",
    fecha_nacimiento: "",
    pais: "",
    estado_civil: "",
    sexo: "Masculino",
    titulo: "",
    direccion_particular: "",
    telefono_particular: "",
    direccion_laboral: "",
    telefono_laboral: "",
    telefono_movil: "",
    notas: "",
  });
  
  // Estados para formulario de nuevo cliente (solo editables: cédula, nombre, observaciones)
  const [nuevoClienteData, setNuevoClienteData] = useState({
    codigo: "",
    nombre: "",
    apellido: "",
    cedula: "",
    fecha_nacimiento: "",
    pais: "",
    estado_civil: "",
    sexo: "",
    titulo: "",
    direccion_particular: "",
    telefono_particular: "",
    direccion_laboral: "",
    telefono_laboral: "",
    telefono_movil: "",
    notas: "",
  });

  const { register, watch, setValue } = useForm({
    defaultValues: {
      precio: 0,
      descuento: 0,
      ivasCuotas: 10,
      formaPago: "Crédito",
      tipoLibreta: "Individual",
      porcentajeComision: 0,
      importeComision: 0,
      cuotasComision: "",
    },
  });

  const precio = watch("precio");
  const descuento = watch("descuento");
  const ivasCuotas = watch("ivasCuotas");

  const calcularPrecioNeto = () => {
    let neto = Number(precio);
    if (aplicarDescuento && descuento) {
      neto = neto - (neto * Number(descuento)) / 100;
    }
    if (aplicarIva) {
      neto = neto + (neto * Number(ivasCuotas)) / 100;
    }
    return neto;
  };


  // Cargar ventas al montar el componente
  // Helper: normaliza ventas, obtiene datos de cliente y vendedor donde falten
  const normalizeVentas = async (ventasRaw: any[]) => {
    const ventasArr = (ventasRaw as any[]) || [];

    // Recolectar ids únicos y también aprovechar clientes/vendedores ya embebidos
    const clienteIds = Array.from(new Set(ventasArr.map((v: any) => v?.cliente_id).filter((id: any) => id != null)));

    // Build initial clientsById from embedded cliente objects to avoid fetching
    const clientsById: Record<string, any> = {};
    ventasArr.forEach((v: any) => {
      if (v && v.cliente && v.cliente.id != null) {
        clientsById[v.cliente.id] = v.cliente;
      }
    });

    // Determine which client ids are missing (not provided embedded) and fetch only those
    const missingClientIds = clienteIds.filter((id: any) => !clientsById[id]);
    if (missingClientIds.length > 0) {
      await Promise.all(missingClientIds.map(async (id: any) => {
        try {
          const c = await apiService.getCliente(id);
          clientsById[id] = c;
        } catch (e) {
          clientsById[id] = null;
          console.warn('No se pudo cargar cliente', id, e);
        }
      }));
    }

    // Build vendedoresById from embedded vendedor objects first
    const vendedoresById: Record<string, any> = {};
    ventasArr.forEach((v: any) => {
      if (v && v.vendedor && v.vendedor.id != null) {
        vendedoresById[v.vendedor.id] = v.vendedor;
      }
    });

    // If any venta lacks embedded vendedor, fetch the vendedores list once and map
    const needsVendedoresFetch = ventasArr.some((v: any) => !(v && v.vendedor));
    if (needsVendedoresFetch) {
      try {
        const vendedoresList: any[] = await apiService.getVendedores();
        vendedoresList.forEach((vd: any) => { if (vd && vd.id != null) vendedoresById[vd.id] = vd; });
      } catch (e) {
        console.warn('No se pudo cargar lista de vendedores', e);
      }
    }

    const mapped = ventasArr.map((venta: any, idx: number) => {
      const clienteObj = venta.cliente || clientsById[venta?.cliente_id] || null;
      const vendedorObj = venta.vendedor || vendedoresById[venta?.vendedor_id] || null;
      const fechaIso = venta && venta.fecha ? (typeof venta.fecha === 'string' ? venta.fecha : new Date(venta.fecha).toISOString()) : null;
      console.log("fechaIso:", fechaIso);
      return {
        id: venta?.id != null ? Number(venta.id) : idx + 1,
        ...venta,
        fecha: fechaIso,
        // ayuda para mostrar la fecha directo si la columna la usa
        fecha_display: fechaIso ? new Date(fechaIso).toLocaleDateString() : null,
        cliente: clienteObj,
        cliente_nombre: clienteObj ? `${clienteObj.nombre || ''} ${clienteObj.apellido || ''}`.trim() : (venta.cliente_nombre ?? (`#${venta?.cliente_id ?? "-"}`)),
        vendedor: vendedorObj,
        vendedor_nombre: vendedorObj ? `${vendedorObj.nombre || ''} ${vendedorObj.apellido || ''}`.trim() : (venta.vendedor_nombre ?? (`#${venta?.vendedor_id ?? "-"}`)),
        ubicacion: venta.ubicacion ?? (venta.numero_venta ?? `Lote #${venta?.lote_id ?? "-"}`),
        precio: venta.precio != null ? Number(venta.precio) : 0,
        precio_neto: venta.precio_neto != null ? Number(venta.precio_neto) : 0,
        // formatted strings for direct display fallback
        precio_display: formatCurrency(venta.precio != null ? Number(venta.precio) : 0),
        precio_neto_display: formatCurrency(venta.precio_neto != null ? Number(venta.precio_neto) : 0),
      };
    });

    return mapped;
  };

  useEffect(() => {
    const cargarVentas = async () => {
      try {
        setLoading(true);
        const data = await apiService.getVentas();
        const ventasRaw = (data as any[]) || [];
        const ventasMapeadas = await normalizeVentas(ventasRaw);
        console.debug("cargarVentas: ventasMapeadas count=", ventasMapeadas.length, ventasMapeadas[0]);
        setVentas(ventasMapeadas);
      } catch (error) {
        console.error("Error cargando ventas:", error);
      } finally {
        setLoading(false);
      }
    };

    if (!showForm) {
      cargarVentas();
    }
  }, [showForm]);

  // Cargar fracciones, vendedores, planes y clientes cuando se abre el formulario
  useEffect(() => {
    const cargarDatosIniciales = async () => {
      if (showForm) {
        try {
          const [fraccionesData, vendedoresData, planesData, clientesData, paisesData] = await Promise.all([
            apiService.getFracciones(),
            apiService.getVendedores(),
            apiService.getTiposComision(),
            apiService.getClientes(),
            apiService.getPaises(),
          ]);
          setFracciones(fraccionesData as any[]);
          setVendedores(vendedoresData as any[]);
          setPlanesComision(planesData as any[]);
          const clientesNormalizados = (clientesData as any[]).map((c: any) => ({
            ...c,
            ci: c.cedula ?? c.ci ?? "",
          }));
          setClientes(clientesNormalizados);
          setPaises(paisesData as any[]);
        } catch (error) {
          console.error("Error cargando datos iniciales:", error);
        }
      }
    };

    cargarDatosIniciales();
  }, [showForm]);

  // Cargar lotes cuando se selecciona fracción
  useEffect(() => {
    const cargarLotes = async () => {
      if (fraccionSeleccionada) {
        try {
          const lotesData = await apiService.getLotes();
          const fraccionId = parseInt(fraccionSeleccionada);
          
          // Filtrar lotes solo por fracción
          const lotesFiltrados = (lotesData as any[]).filter(
            (lote: any) => lote.fraccion_id === fraccionId
          );
          setLotes(lotesFiltrados);
        } catch (error) {
          console.error("Error cargando lotes:", error);
        }
      } else {
        setLotes([]);
      }
    };

    cargarLotes();
  }, [fraccionSeleccionada]);

  // Cargar datos del lote cuando se selecciona
  useEffect(() => {
    const cargarDatosLote = async () => {
      if (fraccionSeleccionada && loteSeleccionado) {
        try {
          // Obtener la manzana del lote seleccionado
          const loteSeleccionadoObj = lotes.find(
            (l: any) => l.numero.toString() === loteSeleccionado
          );
          
          if (loteSeleccionadoObj && loteSeleccionadoObj.manzana) {
            const fraccionId = parseInt(fraccionSeleccionada);
            const manzanaNum = loteSeleccionadoObj.manzana;
            const loteNum = parseInt(loteSeleccionado);
            
            const loteData = await apiService.getLoteByUbicacion(fraccionId, manzanaNum, loteNum);
            setLoteData(loteData as any);
            
            // Establecer precio del lote si está disponible
            if (loteData && (loteData as any).precio) {
              setValue("precio", (loteData as any).precio);
            }
          }
        } catch (error) {
          console.error("Error cargando datos del lote:", error);
          setLoteData(null);
        }
      } else {
        setLoteData(null);
      }
    };

    cargarDatosLote();
  }, [fraccionSeleccionada, loteSeleccionado, lotes, setValue]);

  // Autocompletar datos de comisión cuando se selecciona un plan
  useEffect(() => {
    if (planComisionSeleccionado) {
      const plan = planesComision.find((p: any) => p.id.toString() === planComisionSeleccionado);
      if (plan) {
        const porcentaje = plan.porcentaje || 0;
        setValue("porcentajeComision", porcentaje);
        
        // Calcular importe de comisión basado en precio neto
        const precioNeto = calcularPrecioNeto();
        const importeComision = precioNeto * (porcentaje / 100);
        setValue("importeComision", importeComision);
        
        // Establecer cuotas de comisión
        if (plan.cuotas) {
          setValue("cuotasComision", plan.cuotas);
        }
      }
    }
  }, [planComisionSeleccionado, planesComision, setValue]);

  // Recalcular importe de comisión cuando cambia el precio neto
  useEffect(() => {
    if (planComisionSeleccionado) {
      const plan = planesComision.find((p: any) => p.id.toString() === planComisionSeleccionado);
      if (plan) {
        const porcentaje = plan.porcentaje || 0;
        const precioNeto = calcularPrecioNeto();
        const importeComision = precioNeto * (porcentaje / 100);
        setValue("importeComision", importeComision);
      }
    }
  }, [precio, descuento, aplicarDescuento, aplicarIva, ivasCuotas, planComisionSeleccionado, planesComision, setValue]);

  // Filtrar sugerencias de clientes mientras se escribe
  useEffect(() => {
    if (busquedaCliente.trim().length > 0) {
      const busquedaLower = busquedaCliente.toLowerCase().trim();
      const sugerencias = clientes.filter((cliente: any) => {
        const nombreCompleto = `${cliente.nombre || ""} ${cliente.apellido || ""}`.toLowerCase();
        const ci = (cliente.cedula || cliente.ci || "").toLowerCase();
        return nombreCompleto.includes(busquedaLower) || ci.includes(busquedaLower);
      }).slice(0, 5); // Limitar a 5 sugerencias
      setSugerenciasClientes(sugerencias);
      setMostrarSugerencias(sugerencias.length > 0);
    } else {
      setSugerenciasClientes([]);
      setMostrarSugerencias(false);
    }
  }, [busquedaCliente, clientes]);

  // Buscar cliente por cédula o nombre
  const buscarCliente = async () => {
    if (!busquedaCliente.trim()) return;

    const busquedaLower = busquedaCliente.toLowerCase().trim();
    const clienteEncontrado = clientes.find((cliente: any) => {
      const nombreCompleto = `${cliente.nombre || ""} ${cliente.apellido || ""}`.toLowerCase();
      const ci = (cliente.cedula || cliente.ci || "").toLowerCase();
      return nombreCompleto === busquedaLower || ci === busquedaLower;
    });

    if (clienteEncontrado) {
      // Cargar datos completos del cliente
      try {
        const clienteCompleto = await apiService.getCliente(clienteEncontrado.id);
        setClienteSeleccionado(clienteCompleto as any);
        cargarDatosClienteEnFormulario(clienteCompleto as any);
        setBusquedaCliente("");
        setMostrarSugerencias(false);
      } catch (error) {
        console.error("Error cargando cliente:", error);
        alert("Error al cargar los datos del cliente");
      }
    } else {
      // Cliente no encontrado, mostrar modal para crear nuevo
      setModalNuevoCliente(true);
      setNuevoClienteData({
        codigo: "",
        nombre: busquedaCliente,
        apellido: "",
        cedula: busquedaCliente, // Asumir que es cédula si no se encuentra
        fecha_nacimiento: "",
        pais: "",
        estado_civil: "",
        sexo: "",
        titulo: "",
        direccion_particular: "",
        telefono_particular: "",
        direccion_laboral: "",
        telefono_laboral: "",
        telefono_movil: "",
        notas: "",
      });
    }
  };

  // Cargar datos del cliente en el formulario
  const cargarDatosClienteEnFormulario = (cliente: any) => {
    // Normalizar el valor de sexo: convertir "masculino"/"femenino" a "Masculino"/"Femenino"
    let sexoNormalizado = "Masculino";
    if (cliente.sexo) {
      const sexoLower = cliente.sexo.toLowerCase();
      if (sexoLower === "masculino") {
        sexoNormalizado = "Masculino";
      } else if (sexoLower === "femenino") {
        sexoNormalizado = "Femenino";
      }
    }

    setClienteFormData({
      codigo: cliente.codigo || cliente.id?.toString() || "",
      nombre: cliente.nombre || "",
      apellido: cliente.apellido || "",
      cedula: cliente.cedula || cliente.ci || "",
      fecha_nacimiento: cliente.fecha_nacimiento ? cliente.fecha_nacimiento.split("T")[0] : "",
      pais: cliente.pais || "",
      estado_civil: cliente.estado_civil || "",
      sexo: sexoNormalizado,
      titulo: cliente.titulo || "",
      direccion_particular: cliente.direccion_particular || "",
      telefono_particular: cliente.telefono_particular || "",
      direccion_laboral: cliente.direccion_laboral || "",
      telefono_laboral: cliente.telefono_laboral || "",
      telefono_movil: cliente.telefono_movil || "",
      notas: cliente.notas || "",
    });
  };

  // Guardar nuevo cliente
  const guardarNuevoCliente = async () => {
    try {
      const payload = {
        nombre: nuevoClienteData.nombre,
        apellido: nuevoClienteData.apellido,
        cedula: nuevoClienteData.cedula,
        fecha_nacimiento: nuevoClienteData.fecha_nacimiento || null,
        pais: nuevoClienteData.pais || null,
        estado_civil: nuevoClienteData.estado_civil || null,
        sexo: nuevoClienteData.sexo || null,
        titulo: nuevoClienteData.titulo || null,
        direccion_particular: nuevoClienteData.direccion_particular || null,
        telefono_particular: nuevoClienteData.telefono_particular || null,
        direccion_laboral: nuevoClienteData.direccion_laboral || null,
        telefono_laboral: nuevoClienteData.telefono_laboral || null,
        telefono_movil: nuevoClienteData.telefono_movil || null,
        notas: nuevoClienteData.notas || null,
      };

      const nuevoCliente = await apiService.createCliente(payload);
      
      // Recargar lista de clientes
      const clientesData = await apiService.getClientes();
      const clientesNormalizados = (clientesData as any[]).map((c: any) => ({
        ...c,
        ci: c.cedula ?? c.ci ?? "",
      }));
      setClientes(clientesNormalizados);

      // Cargar datos del nuevo cliente en el formulario
      cargarDatosClienteEnFormulario(nuevoCliente as any);
      setClienteSeleccionado(nuevoCliente as any);
      setModalNuevoCliente(false);
      setBusquedaCliente("");
    } catch (error) {
      console.error("Error guardando cliente:", error);
      alert("Error al guardar el cliente");
    }
  };

  const imprimirContrato = () => {
    // Los datos para el PDF se pueden obtener de la venta seleccionada
    generarContratoVenta({
      numeroVenta: "",
      fecha: new Date().toISOString(),
      cliente: {},
      lote: {},
    });
  };

  const guardarVenta = async () => {
    try {
      // Validar campos requeridos
      if (!loteSeleccionado) {
        alert("Debe seleccionar un lote");
        return;
      }
      if (!clienteSeleccionado || !clienteSeleccionado.id) {
        alert("Debe seleccionar un cliente");
        return;
      }
      if (!vendedorSeleccionado) {
        alert("Debe seleccionar un vendedor");
        return;
      }
      if (!planComisionSeleccionado) {
        alert("Debe seleccionar un plan de comisión");
        return;
      }

      // Obtener valores del formulario
      const getValue = (id: string) => {
        const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
        return el ? el.value : "";
      };

      // Preferir valores controlados por react-hook-form (watch) en lugar de leer el DOM
      const precioValue = Number(precio) || 0;
      const descuentoPorcentaje = aplicarDescuento ? Number(watch("descuento")) || 0 : 0;
      const ivaPorcentaje = aplicarIva ? Number(watch("ivasCuotas")) || 10 : 0;
      const formaPago = watch("formaPago") || "Crédito";
      const tipoLibreta = watch("tipoLibreta") || "Individual";
      const cantidadCuotas = parseInt(getValue("cantidadCuotas")) || 1;
      const fechaInicio = getValue("fechaInicio") || new Date().toISOString().split("T")[0];
      const diaVencimiento = parseInt(getValue("diaVencimiento")) || 1;

      // Construir payload
      // Asegurarnos de enviar el PK `lote_id` (no el número de lote). Preferimos el objeto `loteData` obtenido por ubicación.
      const resolvedLoteId = (loteData && (loteData as any).id) ||
        (lotes.find((l: any) => String(l.numero) === String(loteSeleccionado) && (String(l.fraccion_id || l.fraccion) === String(fraccionSeleccionada))) || {}).id || null;

      if (!resolvedLoteId) {
        alert('No se pudo resolver el lote seleccionado a un id válido. Verifique la fracción/manzana/lote.');
        return;
      }

      const payload = {
        numero_venta: "", // Se generará en el backend
        fecha: new Date().toISOString().split("T")[0],
        lote_id: Number(resolvedLoteId),
        cliente_id: clienteSeleccionado.id,
        vendedor_id: vendedorSeleccionado ? parseInt(vendedorSeleccionado) : undefined,
        precio: precioValue,
        descuento_porcentaje: descuentoPorcentaje,
        iva_porcentaje: ivaPorcentaje,
        forma_pago: formaPago === "Crédito" ? "Credito" : "Contado",
        plan_comision_id: planComisionSeleccionado ? parseInt(planComisionSeleccionado) : undefined,
        comision_porcentaje: watch("porcentajeComision") || 0,
        tipo_libreta: tipoLibreta,
        cobrar_interes: cobrarInteres,
        porcentaje_interes: cobrarInteres ? 3 : 0,
        iva_interes: ivasSobreIntereses,
        cantidad_cuotas: cantidadCuotas,
        fecha_inicio: fechaInicio,
        dia_vencimiento: diaVencimiento,
        estado: "Reserva",
        cuotas_comision: watch("cuotasComision") || ""
      };

      // Llamar al API
      await apiService.createVenta(payload);

      // Mostrar mensaje de éxito con el toast compartido
      showNotification('success', 'Venta registrada correctamente', 'Proceso Completado');
      
      // Recargar lista de ventas y cerrar formulario
      const ventasData = await apiService.getVentas();
      // Normalizar usando helper para obtener cliente/vendedor completos y fecha
      const ventasRaw = (ventasData as any[]) || [];
      const ventasNorm = await normalizeVentas(ventasRaw);
      console.debug("postCreate: ventasNorm count=", ventasNorm.length, ventasNorm[0]);
      setVentas(ventasNorm as any[]);
      // Cerrar formulario y restablecer vista al primer tab
      setShowForm(false);
      setActiveTab("general");
      // Limpiar valores controlados por react-hook-form
      try {
        setValue('precio', 0);
        setValue('descuento', 0);
        setValue('ivasCuotas', 10);
        setValue('formaPago', 'Crédito');
        setValue('tipoLibreta', 'Individual');
        setValue('porcentajeComision', 0);
        setValue('importeComision', 0);
        setValue('cuotasComision', '');
      } catch (e) {
        console.debug('No se pudieron resetear valores RHF:', e);
      }

      // Limpiar formulario
      setLoteSeleccionado("");
      setFraccionSeleccionada("");
      setClienteSeleccionado(null);
      setVendedorSeleccionado("");
      setPlanComisionSeleccionado("");
      setBusquedaCliente("");
      setClienteFormData({
        codigo: "",
        nombre: "",
        apellido: "",
        cedula: "",
        fecha_nacimiento: "",
        pais: "",
        estado_civil: "",
        sexo: "Masculino",
        titulo: "",
        direccion_particular: "",
        telefono_particular: "",
        direccion_laboral: "",
        telefono_laboral: "",
        telefono_movil: "",
        notas: "",
      });
    } catch (error) {
      console.error("Error guardando venta:", error);
      showNotification('error', 'Error al guardar la venta. Por favor, verifique los datos e intente nuevamente.', 'Error');
    }
  };

  return (
    <div className="space-y-6">
      <NotificationBanner />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Registro de Venta
          </h1>
          <p className="text-muted-foreground">
            Registro unificado de operaciones comerciales
          </p>
        </div>
      </div>

      {!showForm ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Lista de Ventas</CardTitle>
            <Button onClick={() => { setActiveTab("general"); setShowForm(true); }}>
              <Plus className="mr-2 h-4 w-4" />
              Nueva Venta
            </Button>
          </CardHeader>
          <CardContent>
            {/* Debug: print sample ventas to help diagnose DataGrid value mapping */}
            {/** Remove this debug log after verification */}
            {console.debug && console.debug('ventas before render sample:', ventas && ventas.length ? ventas[0] : null, 'count=', ventas.length)}
            <div style={{ height: 500, width: "100%" }}>
              <ErrorBoundary>
                <DataGrid
                  rows={ventas}
                  columns={ventasColumns}
                  pageSizeOptions={[10, 25, 50]}
                  disableRowSelectionOnClick
                  localeText={esGridLocale}
                  loading={loading}
                  getRowId={(row) => row.id}
                />
              </ErrorBoundary>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-semibold">Nueva Venta</h2>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowForm(false)}
              >
                <X className="mr-2 h-4 w-4" />
                Cancelar
              </Button>
              <Button variant="outline" size="sm" onClick={imprimirContrato}>
                <FileText className="mr-2 h-4 w-4" />
                Imprimir Contrato
              </Button>
              <Button size="sm" onClick={guardarVenta}>
                <Save className="mr-2 h-4 w-4" />
                Guardar
              </Button>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="general">Datos Generales</TabsTrigger>
          <TabsTrigger value="cliente">Datos del Cliente</TabsTrigger>
          <TabsTrigger value="pagos">Plan de Pagos</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Ubicación del Lote</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fraccion">Fracción *</Label>
                  <Select
                    value={fraccionSeleccionada}
                    onValueChange={(value) => {
                      setFraccionSeleccionada(value);
                      setManzanaSeleccionada("");
                      setLoteSeleccionado("");
                      setLoteData(null);
                    }}
                  >
                    <SelectTrigger id="fraccion">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {fracciones.map((fraccion: any) => (
                        <SelectItem key={fraccion.id} value={fraccion.id.toString()}>
                          {fraccion.numero} - {fraccion.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="manzana">Manzana *</Label>
                  <Input
                    id="manzana"
                    type="number"
                    placeholder="0"
                    value={manzanaSeleccionada}
                    onChange={(e) => {
                      setManzanaSeleccionada(e.target.value);
                      setLoteSeleccionado("");
                      setLoteData(null);
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lote">Lote *</Label>
                  <Select
                    value={loteSeleccionado}
                    onValueChange={(value) => {
                      setLoteSeleccionado(value);
                      // Extraer manzana del lote seleccionado
                      const lote = lotes.find((l: any) => l.numero.toString() === value);
                      if (lote) {
                        setManzanaSeleccionada(lote.manzana?.toString() || "");
                      }
                    }}
                    disabled={!fraccionSeleccionada || lotes.length === 0}
                  >
                    <SelectTrigger id="lote">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {lotes.map((lote: any) => (
                        <SelectItem key={lote.id} value={lote.numero.toString()}>
                          Mz. {lote.manzana} - Lote {lote.numero}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nVentas">N° ventas</Label>
                  <Input id="nVentas" type="number" value="0" disabled />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="estadoLote">Estado del lote</Label>
                <Input
                  id="estadoLote"
                  value={loteData?.estado || ""}
                  disabled
                  placeholder="Seleccione un lote"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Información Financiera</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="precio">Precio *</Label>
                  <Input
                    id="precio"
                    type="number"
                    placeholder="0"
                    {...register("precio")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="descuento">Descuento (%)</Label>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={aplicarDescuento}
                      onCheckedChange={(checked) =>
                        setAplicarDescuento(checked as boolean)
                      }
                    />
                    <Input
                      id="descuento"
                      type="number"
                      placeholder="0"
                      disabled={!aplicarDescuento}
                      {...register("descuento")}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>IVA sobre cuotas</Label>
                  <div className="flex items-center gap-4">
                    <Checkbox
                      checked={aplicarIva}
                      onCheckedChange={(checked) =>
                        setAplicarIva(checked as boolean)
                      }
                    />
                    <Select
                      value={String(ivasCuotas)}
                      onValueChange={(value) =>
                        setValue("ivasCuotas", Number(value) as 5 | 10)
                      }
                      disabled={!aplicarIva}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5%</SelectItem>
                        <SelectItem value="10">10%</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="precioNeto">Precio Neto</Label>
                  <Input
                    id="precioNeto"
                    value={formatCurrency(calcularPrecioNeto())}
                    disabled
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Forma de pago *</Label>
                <RadioGroup defaultValue="Crédito" {...register("formaPago")}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Crédito" id="credito" />
                    <Label htmlFor="credito">Crédito</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Contado" id="contado" />
                    <Label htmlFor="contado">Contado</Label>
                  </div>
                </RadioGroup>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Configuración Comercial</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="vendedor">Vendedor *</Label>
                  <Select
                    value={vendedorSeleccionado}
                    onValueChange={setVendedorSeleccionado}
                  >
                    <SelectTrigger id="vendedor">
                      <SelectValue placeholder="Seleccionar vendedor" />
                    </SelectTrigger>
                    <SelectContent>
                      {vendedores.map((vendedor: any) => (
                        <SelectItem key={vendedor.id} value={vendedor.id.toString()}>
                          {vendedor.nombre} {vendedor.apellido || ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="planComision">Plan de comisión *</Label>
                  <Select
                    value={planComisionSeleccionado}
                    onValueChange={setPlanComisionSeleccionado}
                  >
                    <SelectTrigger id="planComision">
                      <SelectValue placeholder="Seleccionar plan" />
                    </SelectTrigger>
                    <SelectContent>
                      {planesComision.map((plan: any) => (
                        <SelectItem key={plan.id} value={plan.id.toString()}>
                          {plan.descripcion || plan.codigo} ({plan.porcentaje}%)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="porcentajeComision">% Comisión</Label>
                  <Input
                    id="porcentajeComision"
                    type="number"
                    placeholder="0"
                    disabled
                    {...register("porcentajeComision")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="importeComision">Importe comisión</Label>
                  <Input
                    id="importeComision"
                    placeholder="₲ 0"
                    disabled
                    value={formatCurrency(watch("importeComision") || 0)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cuotasComision">Cuotas comisión</Label>
                  <Input
                    id="cuotasComision"
                    placeholder="1,2,3-6,10"
                    {...register("cuotasComision")}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Configuración Adicional</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Tipo de libreta *</Label>
                <RadioGroup
                  defaultValue="Individual"
                  {...register("tipoLibreta")}
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Individual" id="individual" />
                    <Label htmlFor="individual">Individual</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Conjunta" id="conjunta" />
                    <Label htmlFor="conjunta">Conjunta</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    checked={cobrarInteres}
                    onCheckedChange={(checked) =>
                      setCobrarInteres(checked as boolean)
                    }
                  />
                  <Label>Cobrar 3% interés</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    checked={ivasSobreIntereses}
                    onCheckedChange={(checked) =>
                      setIvasSobreIntereses(checked as boolean)
                    }
                  />
                  <Label>Aplicar IVA sobre intereses</Label>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="usuarioRegistra">Usuario que registra</Label>
                <Input id="usuarioRegistra" value="Administrador" disabled />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cliente" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Búsqueda de Cliente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="buscarCliente">Buscar por Cédula o Nombre *</Label>
                <div className="relative">
                  <Input
                    id="buscarCliente"
                    placeholder="Ingrese cédula o nombre del cliente"
                    value={busquedaCliente}
                    onChange={(e) => setBusquedaCliente(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        buscarCliente();
                      }
                    }}
                    onFocus={() => {
                      if (sugerenciasClientes.length > 0) {
                        setMostrarSugerencias(true);
                      }
                    }}
                    onBlur={() => {
                      // Delay para permitir click en sugerencias
                      setTimeout(() => setMostrarSugerencias(false), 200);
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="absolute right-2 top-1/2 -translate-y-1/2"
                    onClick={buscarCliente}
                  >
                    <Search className="h-4 w-4" />
                  </Button>
                  {mostrarSugerencias && sugerenciasClientes.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                      {sugerenciasClientes.map((cliente: any) => (
                        <div
                          key={cliente.id}
                          className="p-2 hover:bg-gray-100 cursor-pointer"
                          onMouseDown={(e) => {
                            e.preventDefault(); // Prevenir que el input pierda el foco
                            setBusquedaCliente(`${cliente.nombre} ${cliente.apellido}`.trim());
                            // Cargar cliente directamente
                            const cargarCliente = async () => {
                              try {
                                const clienteCompleto = await apiService.getCliente(cliente.id);
                                setClienteSeleccionado(clienteCompleto as any);
                                cargarDatosClienteEnFormulario(clienteCompleto as any);
                                setBusquedaCliente("");
                                setMostrarSugerencias(false);
                              } catch (error) {
                                console.error("Error cargando cliente:", error);
                              }
                            };
                            cargarCliente();
                          }}
                        >
                          <div className="font-medium">
                            {cliente.nombre} {cliente.apellido}
                          </div>
                          <div className="text-sm text-gray-500">
                            C.I.: {cliente.cedula || cliente.ci || "N/A"}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Presione Enter o haga clic en buscar. Si el cliente no existe, se abrirá un formulario para crearlo.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Información Personal</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="codigoCliente">Código cliente</Label>
                  <Input
                    id="codigoCliente"
                    placeholder="CLI-001"
                    value={clienteFormData.codigo}
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ci">C.I. Nº</Label>
                  <Input
                    id="ci"
                    placeholder="1.234.567"
                    value={clienteFormData.cedula}
                    disabled
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nombre">Nombre *</Label>
                  <Input
                    id="nombre"
                    placeholder="Nombre"
                    value={clienteFormData.nombre}
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="apellido">Apellido *</Label>
                  <Input
                    id="apellido"
                    placeholder="Apellido"
                    value={clienteFormData.apellido}
                    disabled
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fechaNacimiento">Fecha de Nacimiento</Label>
                  <Input
                    id="fechaNacimiento"
                    type="date"
                    value={clienteFormData.fecha_nacimiento}
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pais">País</Label>
                  <Select value={clienteFormData.pais} disabled>
                    <SelectTrigger id="pais">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {paises.map((pais: any) => (
                        <SelectItem key={pais.id} value={pais.nombre}>
                          {pais.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="estadoCivil">Estado Civil</Label>
                  <Select value={clienteFormData.estado_civil} disabled>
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
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Sexo</Label>
                  <RadioGroup value={clienteFormData.sexo} disabled>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Masculino" id="masculino" />
                      <Label htmlFor="masculino">Masculino</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Femenino" id="femenino" />
                      <Label htmlFor="femenino">Femenino</Label>
                    </div>
                  </RadioGroup>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="titulo">Título</Label>
                  <Input
                    id="titulo"
                    placeholder="Ej: Ingeniero, Doctor"
                    value={clienteFormData.titulo}
                    disabled
                  />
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
                    placeholder="Dirección"
                    value={clienteFormData.direccion_particular}
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="telefonoParticular">
                    Teléfono particular
                  </Label>
                  <Input
                    id="telefonoParticular"
                    placeholder="(021) 123-456"
                    value={clienteFormData.telefono_particular}
                    disabled
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="direccionLaboral">Dirección laboral</Label>
                  <Input
                    id="direccionLaboral"
                    placeholder="Dirección"
                    value={clienteFormData.direccion_laboral}
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="telefonoLaboral">Teléfono laboral</Label>
                  <Input
                    id="telefonoLaboral"
                    placeholder="(021) 123-456"
                    value={clienteFormData.telefono_laboral}
                    disabled
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="telefonoMovil">Teléfono móvil</Label>
                <Input
                  id="telefonoMovil"
                  placeholder="(0981) 123-456"
                  value={clienteFormData.telefono_movil}
                  disabled
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notas">Notas</Label>
                <Textarea
                  id="notas"
                  placeholder="Observaciones adicionales..."
                  rows={4}
                  value={clienteFormData.notas}
                  disabled
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Modal para nuevo cliente */}
        <Dialog open={modalNuevoCliente} onOpenChange={setModalNuevoCliente}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Registrar Nuevo Cliente</DialogTitle>
              <DialogDescription>
                Complete los datos del nuevo cliente. Solo puede editar: Cédula, Nombre y Observaciones.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Información Personal</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="modalCodigoCliente">Código cliente</Label>
                      <Input
                        id="modalCodigoCliente"
                        placeholder="(auto)"
                        value={nuevoClienteData.codigo}
                        disabled
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="modalNombreCliente">Nombre *</Label>
                      <Input
                        id="modalNombreCliente"
                        placeholder="Juan"
                        value={nuevoClienteData.nombre}
                        onChange={(e) =>
                          setNuevoClienteData({ ...nuevoClienteData, nombre: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="modalApellidoCliente">Apellido *</Label>
                      <Input
                        id="modalApellidoCliente"
                        placeholder="Pérez"
                        value={nuevoClienteData.apellido}
                        disabled
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="modalCiCliente">C.I. Nº *</Label>
                      <Input
                        id="modalCiCliente"
                        placeholder="1.234.567"
                        value={nuevoClienteData.cedula}
                        onChange={(e) =>
                          setNuevoClienteData({ ...nuevoClienteData, cedula: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="modalFechaNacimiento">Fecha de Nacimiento</Label>
                      <Input
                        id="modalFechaNacimiento"
                        type="date"
                        value={nuevoClienteData.fecha_nacimiento}
                        disabled
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="modalPaisCliente">País</Label>
                      <Select
                        value={nuevoClienteData.pais}
                        disabled
                      >
                        <SelectTrigger id="modalPaisCliente">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                        <SelectContent>
                          {paises.map((pais: any) => (
                            <SelectItem key={pais.id} value={pais.nombre}>
                              {pais.nombre}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="modalEstadoCivil">Estado Civil</Label>
                      <Select
                        value={nuevoClienteData.estado_civil}
                        disabled
                      >
                        <SelectTrigger id="modalEstadoCivil">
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
                      <Label htmlFor="modalSexoCliente">Sexo</Label>
                      <Select
                        value={nuevoClienteData.sexo}
                        disabled
                      >
                        <SelectTrigger id="modalSexoCliente">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="masculino">Masculino</SelectItem>
                          <SelectItem value="femenino">Femenino</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="modalTituloCliente">Título</Label>
                      <Input
                        id="modalTituloCliente"
                        placeholder="Ing., Dr., Lic."
                        value={nuevoClienteData.titulo}
                        disabled
                      />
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
                      <Label htmlFor="modalDireccionParticular">Dirección particular</Label>
                      <Input
                        id="modalDireccionParticular"
                        placeholder="Calle y número"
                        value={nuevoClienteData.direccion_particular}
                        disabled
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="modalTelefonoParticular">Teléfono particular</Label>
                      <Input
                        id="modalTelefonoParticular"
                        placeholder="(021) 123-456"
                        value={nuevoClienteData.telefono_particular}
                        disabled
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="modalDireccionLaboral">Dirección laboral</Label>
                      <Input
                        id="modalDireccionLaboral"
                        placeholder="Dirección de trabajo"
                        value={nuevoClienteData.direccion_laboral}
                        disabled
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="modalTelefonoLaboral">Teléfono laboral</Label>
                      <Input
                        id="modalTelefonoLaboral"
                        placeholder="(021) 654-321"
                        value={nuevoClienteData.telefono_laboral}
                        disabled
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="modalTelefonoMovil">Teléfono móvil</Label>
                    <Input
                      id="modalTelefonoMovil"
                      placeholder="0981-123456"
                      value={nuevoClienteData.telefono_movil}
                      disabled
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="modalNotasCliente">Notas *</Label>
                    <Textarea
                      id="modalNotasCliente"
                      rows={4}
                      placeholder="Observaciones sobre el cliente..."
                      value={nuevoClienteData.notas}
                      onChange={(e) =>
                        setNuevoClienteData({ ...nuevoClienteData, notas: e.target.value })
                      }
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setModalNuevoCliente(false)}>
                Cancelar
              </Button>
              <Button
                onClick={guardarNuevoCliente}
                disabled={!nuevoClienteData.nombre || !nuevoClienteData.cedula}
              >
                <Save className="mr-2 h-4 w-4" />
                Guardar Cliente
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <TabsContent value="pagos" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Configuración de Cuotas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cantidadCuotas">Cantidad de cuotas *</Label>
                  <Input id="cantidadCuotas" type="number" placeholder="12" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fechaInicio">Fecha inicio *</Label>
                  <Input id="fechaInicio" type="date" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="diaVencimiento">Día de vencimiento *</Label>
                  <Input
                    id="diaVencimiento"
                    type="number"
                    min="1"
                    max="31"
                    placeholder="15"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tipoInteres">Tipo de interés</Label>
                  <Select>
                    <SelectTrigger id="tipoInteres">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fijo">Fijo</SelectItem>
                      <SelectItem value="variable">Variable</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="porcentajeInteres">% Interés</Label>
                  <Input id="porcentajeInteres" type="number" placeholder="3" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Calendario de Pagos</CardTitle>
              <CardDescription>Vista previa del plan de cuotas</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Checkbox id="generarCalendario" />
                  <Label htmlFor="generarCalendario">
                    Generar calendario completo
                  </Label>
                </div>

                <div className="rounded-md border">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="p-2 text-left">Cuota</th>
                        <th className="p-2 text-left">Mes/Año</th>
                        <th className="p-2 text-right">Capital</th>
                        <th className="p-2 text-right">Interés</th>
                        <th className="p-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[1, 2, 3, 4, 5].map((i) => (
                        <tr key={i} className="border-t">
                          <td className="p-2">{i}</td>
                          <td className="p-2">Ene/2025</td>
                          <td className="p-2 text-right">₲ 5.000.000</td>
                          <td className="p-2 text-right">₲ 150.000</td>
                          <td className="p-2 text-right font-medium">
                            ₲ 5.150.000
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
        </div>
      )}
    </div>
  );
}
