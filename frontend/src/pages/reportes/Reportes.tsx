"use client";

import { useEffect, useState } from "react";
import { usePermisos } from "@/hooks/usePermisos";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { FileText, Check, X, Loader2 } from "lucide-react";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AccesoDenegado } from "@/components/AccesoDenegado";
import {
  generarEstadoCuenta,
  generarClientesAtrasados,
  generarLiquidacionComision,
  generarRegistroLotes,
  generarListadoReclamo,
  generarConsultaTransferencias,
  generarReporteSaldoPorFraccion,
  generarComparativoCobranza,
  generarVentasPeriodo,
  generarCobranzasPeriodo,
  generarLotesDisponibles,
  generarPlanillaCajaReporte,
  generarRendicionPropietario,
  generarClientesPorFraccion,
  generarCuadroAnualIngresos,
} from "@/lib/pdfGenerator";
import { apiService } from "@/services/api"
import { logger } from "@/lib/logger"
import { LogViewer } from "@/components/LogViewer"
import { useAuthStore } from "@/store/authStore"

// Configuración de filtros disponibles por tipo de reporte
const filtrosPorReporte: Record<string, {
  fechaDesde: boolean;
  fechaHasta: boolean;
  fraccion: boolean;
  vendedor: boolean;
  estadoCuotas: boolean;
}> = {
  "estado-cuenta": { fechaDesde: false, fechaHasta: false, fraccion: false, vendedor: false, estadoCuotas: false },
  "clientes-atrasados": { fechaDesde: true, fechaHasta: false, fraccion: true, vendedor: false, estadoCuotas: false },
  "clientes-reclamo": { fechaDesde: true, fechaHasta: false, fraccion: true, vendedor: false, estadoCuotas: false },
  "comision-vendedores": { fechaDesde: true, fechaHasta: true, fraccion: false, vendedor: false, estadoCuotas: false },
  "consulta-transferencias": { fechaDesde: true, fechaHasta: true, fraccion: true, vendedor: false, estadoCuotas: false },
  "saldo-fraccion": { fechaDesde: true, fechaHasta: false, fraccion: true, vendedor: false, estadoCuotas: false },
  "comparativo-cobranza": { fechaDesde: true, fechaHasta: true, fraccion: false, vendedor: false, estadoCuotas: false },
  "registro-lotes": { fechaDesde: false, fechaHasta: false, fraccion: true, vendedor: false, estadoCuotas: false },
  "ventas-periodo": { fechaDesde: true, fechaHasta: true, fraccion: true, vendedor: true, estadoCuotas: false },
  "cobranzas-periodo": { fechaDesde: true, fechaHasta: true, fraccion: true, vendedor: false, estadoCuotas: true },
  "lotes-disponibles": { fechaDesde: false, fechaHasta: false, fraccion: true, vendedor: false, estadoCuotas: false },
  "planilla-caja": { fechaDesde: true, fechaHasta: false, fraccion: false, vendedor: false, estadoCuotas: false },
  "rendicion-propietario": { fechaDesde: true, fechaHasta: true, fraccion: true, vendedor: false, estadoCuotas: false },
  "clientes-por-fraccion": { fechaDesde: false, fechaHasta: false, fraccion: true, vendedor: false, estadoCuotas: false },
  "cuadro-anual-ingresos": { fechaDesde: true, fechaHasta: false, fraccion: true, vendedor: false, estadoCuotas: false },
};

export function Reportes() {
  const { obtenerPermisosPantalla, loading: permisosLoading } = usePermisos();
  const { user } = useAuthStore();
  const [tipoReporte, setTipoReporte] = useState("");
  const [loading, setLoading] = useState(false);
  
  // Estado del formulario general (filtros comunes)
  const [filtrosGenerales, setFiltrosGenerales] = useState({
    fechaDesde: "",
    fechaHasta: "",
    fraccion: "",
    vendedor: "",
    estadoCuotas: "todos"
  });
  
  // Estado del formulario específico (filtros por tipo de reporte)
  const [filtrosEspecificos, setFiltrosEspecificos] = useState<any>({
    clienteEstado: "",
    incluirEstado: "todas",
    vencidosHasta: "",
    fraccionReclamo: "",
    incluirTelefono: true,
    incluirDireccion: true,
    agruparPor: "vendedor"
  });
  
  // Opciones de reporte
  const [incluirTotales, setIncluirTotales] = useState(true);
  const [exportarFormato, setExportarFormato] = useState(true);
  
  const [lotesList, setLotesList] = useState<Array<any>>([]);
  const [fraccionesList, setFraccionesList] = useState<Array<any>>([]);
  const [vendedoresList, setVendedoresList] = useState<Array<any>>([]);
  const [clientesList, setClientesList] = useState<Array<any>>([]);
  
  // Notification state for toast
  const [notification, setNotification] = useState<{
    type: "success" | "error" | null;
    title?: string;
    message: string;
  }>({ type: null, message: "" });
  
  useEffect(() => {
    async function cargarDatos() {
      try {
        const lotesTemp = await apiService.getLotes();
        setLotesList(lotesTemp);
        const fraccionesTemp = await apiService.getFracciones();
        // Filtrar solo fracciones activas y eliminar duplicados por ID
        const fraccionesUnicas = (fraccionesTemp as any[]).filter((fraccion, index, self) =>
          fraccion.activo !== false && 
          index === self.findIndex((f) => f.id === fraccion.id)
        );
        setFraccionesList(fraccionesUnicas);
        const vendedoresTemp = await apiService.getVendedores();
        setVendedoresList(vendedoresTemp);
        const clientesTemp = await apiService.getClientes();
        setClientesList(clientesTemp);
      } catch (error) {
        // Silenciar errores
      }
    }
    cargarDatos()
  }, []);

  // Obtener permisos de reportes
  const permisosReportes = obtenerPermisosPantalla("reportes");
  
  // Obtener configuración de filtros para el reporte actual
  const filtrosDisponibles = tipoReporte ? filtrosPorReporte[tipoReporte] || {
    fechaDesde: false,
    fechaHasta: false,
    fraccion: false,
    vendedor: false,
    estadoCuotas: false
  } : {
    fechaDesde: false,
    fechaHasta: false,
    fraccion: false,
    vendedor: false,
    estadoCuotas: false
  };

  const showNotification = (
    type: "success" | "error",
    message?: string,
    title?: string
  ) => {
    if (type === "success") {
      setNotification({
        type,
        title: title ?? "Proceso Completado",
        message: message ?? "",
      });
    } else {
      setNotification({
        type,
        title: title ?? "Error",
        message: message ?? "",
      });
    }
    // Auto-hide after 5 seconds
    setTimeout(() => {
      setNotification({ type: null, message: "" });
    }, 5000);
  };

  useEffect(() => {
    async function cargarDatos() {
      try {
        const lotesTemp = await apiService.getLotes();
        setLotesList(lotesTemp);
        const fraccionesTemp = await apiService.getFracciones();
        // Filtrar solo fracciones activas y eliminar duplicados por ID
        const fraccionesUnicas = (fraccionesTemp as any[]).filter((fraccion, index, self) =>
          fraccion.activo !== false && 
          index === self.findIndex((f) => f.id === fraccion.id)
        );
        setFraccionesList(fraccionesUnicas);
        const vendedoresTemp = await apiService.getVendedores();
        setVendedoresList(vendedoresTemp);
        const clientesTemp = await apiService.getClientes();
        setClientesList(clientesTemp);
      } catch (error) {
        // Silenciar errores
      }
    }
    cargarDatos()
  }, [])

  const cargarDatosReporte = async () => {
    if (!tipoReporte) {
      showNotification("error", "Seleccione un tipo de reporte");
      return null;
    }

    logger.info('Iniciando carga de datos del reporte', { tipoReporte });
    setLoading(true);
    try {
      let data: any = null;
      
      logger.debug('Ejecutando switch para tipo de reporte', { tipoReporte });
      
      switch (tipoReporte) {
        case "estado-cuenta": {
          if (!filtrosEspecificos.clienteEstado) {
            showNotification("error", "Debe seleccionar un cliente");
            return null;
          }
          const clienteId = clientesList.find(c => 
            `${c.nombre} ${c.apellido}` === filtrosEspecificos.clienteEstado
          )?.id;
          if (!clienteId) {
            showNotification("error", "Cliente no encontrado");
            return null;
          }
          data = await apiService.getEstadoCuenta(clienteId, undefined, filtrosEspecificos.incluirEstado);
          // Transformar datos al formato esperado
          data = {
            cliente: data.cliente,
            numeroVenta: data.numeroVenta,
            cuenta: data.cuenta,
            manzana: data.manzana,
            lote: data.lote,
            cuotas: data.cuotas.map((c: any) => ({
              numero: c.numero,
              mes: c.mes,
              importe: c.importe,
              interes: c.interes,
              iva: c.iva || 0,
              total: c.total,
              fechaPago: c.fechaPago,
              saldo: c.saldo,
              estado: c.estado || (c.fechaPago ? 'Pagada' : 'Pendiente')
            })),
            total_pagado: data.total_pagado || 0,
            total_adeudado: data.total_adeudado || 0
          };
          break;
        }
        case "clientes-atrasados":
          data = await apiService.getClientesAtrasados(
            filtrosGenerales.fechaDesde || undefined,
            filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0" ? parseInt(filtrosGenerales.fraccion) : undefined,
            filtrosEspecificos.incluirTelefono,
            filtrosEspecificos.incluirDireccion
          );
          break;
        case "clientes-reclamo": {
          const dataReclamo = await apiService.getClientesReclamo(
            filtrosGenerales.fechaDesde || undefined,
            filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0" ? parseInt(filtrosGenerales.fraccion) : undefined,
            filtrosEspecificos.incluirTelefono,
            filtrosEspecificos.incluirDireccion
          );
          // Transformar datos al formato esperado por el PDF
          const fraccionNombre = filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0"
            ? fraccionesList.find(f => f.id.toString() === filtrosGenerales.fraccion)?.nombre || ''
            : '';
          data = {
            reclamos: dataReclamo.reclamos || dataReclamo || [],
            fechaCorte: filtrosGenerales.fechaDesde || new Date().toISOString().split('T')[0],
            fraccion: filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0" ? filtrosGenerales.fraccion : '',
            nombreFraccion: fraccionNombre,
            fecha: filtrosGenerales.fechaDesde || new Date().toISOString().split('T')[0]
          };
          break;
        }
        case "comision-vendedores":
          data = await apiService.getComisionVendedores(
            filtrosGenerales.fechaDesde || undefined,
            filtrosGenerales.fechaHasta || undefined
          );
          // Agregar fechas al objeto de datos para el PDF
          if (data && !data.fechaDesde) {
            data.fechaDesde = filtrosGenerales.fechaDesde || new Date().toISOString().split('T')[0];
            data.fechaHasta = filtrosGenerales.fechaHasta || new Date().toISOString().split('T')[0];
          }
          break;
        case "saldo-fraccion":
          data = await apiService.getSaldoFraccion(
            filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0" ? parseInt(filtrosGenerales.fraccion) : undefined,
            filtrosGenerales.fechaDesde || undefined
          );
          break;
        case "comparativo-cobranza":
          if (!filtrosGenerales.fechaDesde || !filtrosGenerales.fechaHasta) {
            showNotification("error", "Debe seleccionar fechas desde y hasta");
            return null;
          }
          data = await apiService.getComparativoCobranza(filtrosGenerales.fechaDesde, filtrosGenerales.fechaHasta);
          break;
        case "registro-lotes": {
          if (!filtrosEspecificos.clienteEstado) {
            showNotification("error", "Debe seleccionar un cliente");
            return null;
          }
          const clienteIdReg = clientesList.find(c => 
            `${c.nombre} ${c.apellido}` === filtrosEspecificos.clienteEstado
          )?.id;
          if (!clienteIdReg) {
            showNotification("error", "Cliente no encontrado");
            return null;
          }
          data = await apiService.getRegistroLotes(
            clienteIdReg,
            filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0" ? parseInt(filtrosGenerales.fraccion) : undefined,
            undefined,
            undefined
          );
          break;
        }
        case "ventas-periodo":
          if (!filtrosGenerales.fechaDesde || !filtrosGenerales.fechaHasta) {
            showNotification("error", "Debe seleccionar fechas desde y hasta");
            return null;
          }
          data = await apiService.getVentasPeriodo(
            filtrosGenerales.fechaDesde,
            filtrosGenerales.fechaHasta,
            filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0" ? parseInt(filtrosGenerales.fraccion) : undefined,
            filtrosGenerales.vendedor && filtrosGenerales.vendedor !== "0" ? parseInt(filtrosGenerales.vendedor) : undefined
          );
          break;
        case "cobranzas-periodo":
          if (!filtrosGenerales.fechaDesde || !filtrosGenerales.fechaHasta) {
            showNotification("error", "Debe seleccionar fechas desde y hasta");
            return null;
          }
          data = await apiService.getCobranzasPeriodo(
            filtrosGenerales.fechaDesde,
            filtrosGenerales.fechaHasta,
            filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0" ? parseInt(filtrosGenerales.fraccion) : undefined,
            filtrosGenerales.estadoCuotas !== "todos" ? filtrosGenerales.estadoCuotas : undefined
          );
          break;
        case "lotes-disponibles":
          data = await apiService.getLotesDisponibles(
            filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0" ? parseInt(filtrosGenerales.fraccion) : undefined
          );
          break;
        case "consulta-transferencias": {
          const clienteIdTrans = filtrosEspecificos.clienteEstado && filtrosEspecificos.clienteEstado !== "todos" 
            ? clientesList.find(c => 
                `${c.nombre} ${c.apellido}` === filtrosEspecificos.clienteEstado
              )?.id 
            : undefined;
          data = await apiService.getConsultaTransferencias(
            clienteIdTrans,
            filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0" ? parseInt(filtrosGenerales.fraccion) : undefined,
            filtrosGenerales.fechaDesde || undefined,
            filtrosGenerales.fechaHasta || undefined
          );
          break;
        }
        case "planilla-caja":
          data = await apiService.getPlanillaCaja(filtrosGenerales.fechaDesde || undefined);
          break;
        case "rendicion-propietario":
          if (!filtrosGenerales.fechaDesde || !filtrosGenerales.fechaHasta) {
            showNotification("error", "Debe seleccionar fechas desde y hasta");
            return null;
          }
          if (!filtrosGenerales.fraccion || filtrosGenerales.fraccion === "0") {
            showNotification("error", "Debe seleccionar una fracción");
            return null;
          }
          data = await apiService.getRendicionPropietario(
            filtrosGenerales.fechaDesde,
            filtrosGenerales.fechaHasta,
            parseInt(filtrosGenerales.fraccion)
          );
          break;
        case "clientes-por-fraccion":
          data = await apiService.getClientesPorFraccion(
            filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0" ? parseInt(filtrosGenerales.fraccion) : undefined
          );
          break;
        case "cuadro-anual-ingresos": {
          const anio = filtrosGenerales.fechaDesde 
            ? parseInt(filtrosGenerales.fechaDesde.substring(0, 4))
            : new Date().getFullYear();
          data = await apiService.getCuadroAnualIngresos(
            anio,
            filtrosGenerales.fraccion && filtrosGenerales.fraccion !== "0" ? parseInt(filtrosGenerales.fraccion) : undefined
          );
          break;
        }
        default:
          showNotification("error", "Tipo de reporte no implementado");
          return null;
      }
      
      logger.info('Datos del reporte cargados exitosamente', { 
        tipoReporte, 
        hasData: !!data,
        dataType: data ? typeof data : 'null'
      });
      
      return data;
    } catch (error: any) {
      logger.error('Error al cargar datos del reporte', { 
        tipoReporte, 
        error: error.message,
        stack: error.stack 
      });
      showNotification("error", `Error al cargar datos del reporte: ${error.message || 'Error desconocido'}`);
      return null;
    } finally {
      setLoading(false);
      logger.debug('Finalizada carga de datos del reporte', { tipoReporte });
    }
  };

  const generarReporte = async () => {
    logger.info('Iniciando generación de reporte', { tipoReporte, filtrosGenerales, filtrosEspecificos });
    
    // Generar reporte directamente muestra el PDF
    logger.debug('Cargando datos del reporte...');
    const data = await cargarDatosReporte();
    
    if (!data) {
      logger.warn('No se pudieron cargar los datos del reporte', { tipoReporte });
      return;
    }
    
    logger.info('Datos del reporte cargados exitosamente', { 
      tipoReporte, 
      dataKeys: Object.keys(data),
      dataSize: JSON.stringify(data).length 
    });
    
    await generarReporteConDatos(data, false);
  };

  const generarReporteConDatos = async (data: any, imprimir: boolean = false) => {
    logger.info('Generando reporte con datos', { tipoReporte, imprimir, dataKeys: Object.keys(data) });
    
    // Agregar información del usuario que genera el reporte
    const usuarioNombre = user?.nombre || user?.usuario || 'Usuario';
    const datosConUsuario = {
      ...data,
      usuario: usuarioNombre,
      usuarioGenerador: usuarioNombre
    };
    
    try {
      logger.debug(`Ejecutando generador de PDF para: ${tipoReporte}`);
      
      switch (tipoReporte) {
        case "estado-cuenta":
          await generarEstadoCuenta(datosConUsuario);
          break;
        case "consulta-transferencias":
          await generarConsultaTransferencias(datosConUsuario);
          break;
        case "ventas-periodo":
          await generarVentasPeriodo(datosConUsuario);
          break;
        case "cobranzas-periodo":
          await generarCobranzasPeriodo(datosConUsuario);
          break;
        case "lotes-disponibles":
          await generarLotesDisponibles(datosConUsuario);
          break;
        case "saldo-fraccion":
          await generarReporteSaldoPorFraccion(datosConUsuario);
          break;
        case "comparativo-cobranza":
          await generarComparativoCobranza(datosConUsuario);
          break;
        case "clientes-reclamo":
          await generarListadoReclamo(datosConUsuario);
          break;
        case "comision-vendedores":
          await generarLiquidacionComision(datosConUsuario);
          break;
        case "clientes-atrasados":
          await generarClientesAtrasados(datosConUsuario);
          break;
        case "registro-lotes":
          await generarRegistroLotes(datosConUsuario);
          break;
        case "planilla-caja":
          await generarPlanillaCajaReporte(datosConUsuario);
          break;
        case "rendicion-propietario":
          await generarRendicionPropietario(datosConUsuario);
          break;
        case "clientes-por-fraccion":
          await generarClientesPorFraccion(datosConUsuario);
          break;
        case "cuadro-anual-ingresos":
          await generarCuadroAnualIngresos(datosConUsuario);
          break;
        default:
          logger.error('Tipo de reporte no implementado', { tipoReporte });
          showNotification("error", "Seleccione un tipo de reporte válido antes de generar.");
      }
      
      logger.info('Reporte generado exitosamente', { tipoReporte });
    } catch (error: any) {
      logger.error('Error al generar el reporte', { 
        tipoReporte, 
        error: error.message,
        stack: error.stack 
      });
      showNotification(
        "error",
        `Error al generar el reporte: ${error.message || "Error desconocido"}`
      );
    }
  };


  if (permisosLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!permisosReportes.listar) {
    return <AccesoDenegado />;
  }

  return (
    <div className="space-y-6">
      <LogViewer />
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
            <AlertTitle>
              {notification.title ??
                (notification.type === "success" ? "Proceso Completado" : "Error")}
            </AlertTitle>
            <AlertDescription>{notification.message}</AlertDescription>
          </Alert>
        </div>
      )}
      
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Generador de Reportes
        </h1>
        <p className="text-muted-foreground">
          Generación y exportación de reportes del sistema
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Selector de Parámetros Comunes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tipoReporte">Tipo de Reporte <span className="text-red-500">*</span></Label>
            <Select value={tipoReporte} onValueChange={(valor) => {
              // Limpiar todo el formulario al cambiar el tipo de reporte
              setTipoReporte(valor);
              setFiltrosGenerales({
                fechaDesde: "",
                fechaHasta: "",
                fraccion: "",
                vendedor: "",
                estadoCuotas: "todos"
              });
              setFiltrosEspecificos({
                clienteEstado: "",
                incluirEstado: "todas",
                vencidosHasta: "",
                fraccionReclamo: "",
                incluirTelefono: true,
                incluirDireccion: true,
                agruparPor: "vendedor"
              });
            }}>
              <SelectTrigger id="tipoReporte">
                <SelectValue placeholder="Seleccionar tipo de reporte" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="estado-cuenta">Estado de Cuenta</SelectItem>
                <SelectItem value="clientes-reclamo">
                  Clientes para Reclamo
                </SelectItem>
                <SelectItem value="comision-vendedores">
                  Comisión de Vendedores
                </SelectItem>
                <SelectItem value="consulta-transferencias">
                  Consulta Transferencias
                </SelectItem>
                <SelectItem value="saldo-fraccion">
                  Saldo por Fracción
                </SelectItem>
                <SelectItem value="comparativo-cobranza">
                  Comparativo Cobranza
                </SelectItem>
                <SelectItem value="clientes-atrasados">
                  Clientes Atrasados
                </SelectItem>
                <SelectItem value="registro-lotes">
                  Registro de Lotes por Cliente
                </SelectItem>
                <SelectItem value="ventas-periodo">
                  Ventas por Período
                </SelectItem>
                <SelectItem value="cobranzas-periodo">
                  Cobranzas por Período
                </SelectItem>
                <SelectItem value="lotes-disponibles">
                  Lotes Disponibles
                </SelectItem>
                <SelectItem value="planilla-caja">
                  Planilla de Caja
                </SelectItem>
                <SelectItem value="rendicion-propietario">
                  Planilla General de Rendición al Propietario
                </SelectItem>
                <SelectItem value="clientes-por-fraccion">
                  Clientes por Fracción
                </SelectItem>
                <SelectItem value="cuadro-anual-ingresos">
                  Cuadro Anual de Ingresos
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {(filtrosDisponibles.fechaDesde || filtrosDisponibles.fechaHasta) && (
            <div className="grid grid-cols-2 gap-4">
              {filtrosDisponibles.fechaDesde && (
                <div className="space-y-2">
                  <Label htmlFor="fechaDesde">
                    {tipoReporte === "clientes-atrasados" || tipoReporte === "clientes-reclamo" 
                      ? "Vencidos hasta" 
                      : tipoReporte === "planilla-caja" 
                      ? "Fecha" 
                      : tipoReporte === "cuadro-anual-ingresos"
                      ? "Año"
                      : tipoReporte === "saldo-fraccion"
                      ? "Fecha de corte"
                      : "Fecha Desde"}
                  </Label>
                  <Input 
                    id="fechaDesde" 
                    type={tipoReporte === "cuadro-anual-ingresos" ? "number" : "date"}
                    value={tipoReporte === "cuadro-anual-ingresos" 
                      ? (filtrosGenerales.fechaDesde ? parseInt(filtrosGenerales.fechaDesde.substring(0, 4)) : new Date().getFullYear())
                      : filtrosGenerales.fechaDesde}
                    onChange={(e) => {
                      if (tipoReporte === "cuadro-anual-ingresos") {
                        const anio = e.target.value;
                        setFiltrosGenerales({...filtrosGenerales, fechaDesde: `${anio}-01-01`});
                      } else {
                        setFiltrosGenerales({...filtrosGenerales, fechaDesde: e.target.value});
                      }
                    }}
                    placeholder={tipoReporte === "cuadro-anual-ingresos" ? "Ej: 2024" : undefined}
                    min={tipoReporte === "cuadro-anual-ingresos" ? "2000" : undefined}
                    max={tipoReporte === "cuadro-anual-ingresos" ? "2100" : undefined}
                  />
                </div>
              )}
              {filtrosDisponibles.fechaHasta && (
                <div className="space-y-2">
                  <Label htmlFor="fechaHasta">Fecha Hasta</Label>
                  <Input 
                    id="fechaHasta" 
                    type="date" 
                    value={filtrosGenerales.fechaHasta}
                    onChange={(e) => setFiltrosGenerales({...filtrosGenerales, fechaHasta: e.target.value})}
                  />
                </div>
              )}
            </div>
          )}
          
          {(filtrosDisponibles.fraccion || filtrosDisponibles.vendedor) && (
            <div className="grid grid-cols-2 gap-4">
              {filtrosDisponibles.fraccion && (
                <div className="space-y-2">
                  <Label htmlFor="fraccion">Fracción</Label>
                  <Select value={filtrosGenerales.fraccion} onValueChange={(val) => setFiltrosGenerales({...filtrosGenerales, fraccion: val})}>
                    <SelectTrigger id="fraccion">
                      <SelectValue placeholder="Seleccione una Fracción" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Todas las fracciones</SelectItem>
                      {fraccionesList && (
                        fraccionesList.map(fraccion => (
                          <SelectItem key={fraccion.id} value={fraccion.id.toString()}>
                            {fraccion.numero} - {fraccion.nombre || ''}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {filtrosDisponibles.vendedor && (
                <div className="space-y-2">
                  <Label htmlFor="vendedores">Vendedores</Label>
                  <Select value={filtrosGenerales.vendedor} onValueChange={(val) => setFiltrosGenerales({...filtrosGenerales, vendedor: val})}>
                    <SelectTrigger id="vendedores">
                      <SelectValue placeholder="Seleccionar vendedores" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Todos los vendedores</SelectItem>
                      {vendedoresList && (
                        vendedoresList.map(vendedor => (
                          <SelectItem key={vendedor.id} value={vendedor.id.toString()}>{vendedor.nombre}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}
          
          {filtrosDisponibles.estadoCuotas && (
            <div className="space-y-2">
              <Label htmlFor="estado">Estados de cuotas</Label>
              <Select value={filtrosGenerales.estadoCuotas} onValueChange={(val) => setFiltrosGenerales({...filtrosGenerales, estadoCuotas: val})}>
                <SelectTrigger id="estado">
                  <SelectValue placeholder="Filtrar por estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="pendientes">Pendientes</SelectItem>
                  <SelectItem value="pagadas">Pagadas</SelectItem>
                  <SelectItem value="vencidas">Vencidas</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </Card>

      {tipoReporte === "estado-cuenta" && (
        <Card>
          <CardHeader>
            <CardTitle>Parámetros: Estado de Cuenta</CardTitle>
            <CardDescription>
              Configuración específica para estado de cuenta
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="clienteEstado">Cliente <span className="text-red-500">*</span></Label>
              <Select value={filtrosEspecificos.clienteEstado} onValueChange={(val) => setFiltrosEspecificos({...filtrosEspecificos, clienteEstado: val})}>
                <SelectTrigger id="clienteEstado">
                  <SelectValue placeholder="Seleccionar cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clientesList.map((cliente) => (
                    <SelectItem key={cliente.id} value={`${cliente.nombre} ${cliente.apellido}`}>
                      {cliente.nombre} {cliente.apellido}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Incluir</Label>
              <RadioGroup value={filtrosEspecificos.incluirEstado} onValueChange={(val) => setFiltrosEspecificos({...filtrosEspecificos, incluirEstado: val})}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="todas" id="todas" />
                  <Label htmlFor="todas">Todas</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="pendientes" id="pendientes" />
                  <Label htmlFor="pendientes">Solo pendientes</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="pagadas" id="pagadas" />
                  <Label htmlFor="pagadas">Pagadas</Label>
                </div>
              </RadioGroup>
            </div>
          </CardContent>
        </Card>
      )}

      {tipoReporte === "registro-lotes" && (
        <Card>
          <CardHeader>
            <CardTitle>Parámetros: Registro de Lotes por Cliente</CardTitle>
            <CardDescription>
              Configuración para registro de lotes por cliente
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="clienteRegistroLotes">Cliente <span className="text-red-500">*</span></Label>
              <Select value={filtrosEspecificos.clienteEstado} onValueChange={(val) => setFiltrosEspecificos({...filtrosEspecificos, clienteEstado: val})}>
                <SelectTrigger id="clienteRegistroLotes">
                  <SelectValue placeholder="Seleccionar cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clientesList.map((cliente) => (
                    <SelectItem key={cliente.id} value={`${cliente.nombre} ${cliente.apellido}`}>
                      {cliente.nombre} {cliente.apellido}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {tipoReporte === "consulta-transferencias" && (
        <Card>
          <CardHeader>
            <CardTitle>Parámetros: Consulta Transferencias</CardTitle>
            <CardDescription>
              Configuración para consulta de transferencias
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="clienteTransferencias">Cliente (Opcional)</Label>
              <Select value={filtrosEspecificos.clienteEstado || ""} onValueChange={(val) => setFiltrosEspecificos({...filtrosEspecificos, clienteEstado: val || ""})}>
                <SelectTrigger id="clienteTransferencias">
                  <SelectValue placeholder="Todos los clientes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los clientes</SelectItem>
                  {clientesList.map((cliente) => (
                    <SelectItem key={cliente.id} value={`${cliente.nombre} ${cliente.apellido}`}>
                      {cliente.nombre} {cliente.apellido}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {(tipoReporte === "clientes-reclamo" || tipoReporte === "clientes-atrasados") && (
        <Card>
          <CardHeader>
            <CardTitle>Parámetros: {tipoReporte === "clientes-reclamo" ? "Clientes para Reclamo" : "Clientes Atrasados"}</CardTitle>
            <CardDescription>
              Configuración para listado de clientes morosos
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <Label>Incluir en el reporte</Label>
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="incluirTelefono" 
                  checked={filtrosEspecificos.incluirTelefono}
                  onCheckedChange={(checked) => setFiltrosEspecificos({...filtrosEspecificos, incluirTelefono: checked === true})}
                />
                <Label htmlFor="incluirTelefono">Teléfono</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="incluirDireccion" 
                  checked={filtrosEspecificos.incluirDireccion}
                  onCheckedChange={(checked) => setFiltrosEspecificos({...filtrosEspecificos, incluirDireccion: checked === true})}
                />
                <Label htmlFor="incluirDireccion">Dirección</Label>
              </div>
            </div>
          </CardContent>
        </Card>
      )}


      <Card>
        <CardHeader>
          <CardTitle>Acciones</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox 
                id="incluirTotales" 
                checked={incluirTotales}
                onCheckedChange={(checked) => setIncluirTotales(checked === true)}
              />
              <Label htmlFor="incluirTotales">
                Incluir totales por sección
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox 
                id="exportarFormato" 
                checked={exportarFormato}
                onCheckedChange={(checked) => setExportarFormato(checked === true)}
              />
              <Label htmlFor="exportarFormato">
                Exportar con logos y formato
              </Label>
            </div>
          </div>

          <div className="flex gap-2 pt-4">
            <Button 
              className="flex-1" 
              onClick={generarReporte}
              disabled={loading || !tipoReporte}
            >
              <FileText className="mr-2 h-4 w-4" />
              {loading ? "Cargando..." : "Generar Reporte"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
