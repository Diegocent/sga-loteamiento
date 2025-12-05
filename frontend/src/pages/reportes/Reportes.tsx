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
import { FileText, Check, X } from "lucide-react";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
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
  generarCobranzasRealizadas,
  generarConsultaVencimientos,
  generarRendicionPropietario,
  generarPresupuestoCobranza,
  generarClientesPorFraccion,
  generarConsultaFracciones,
  generarCuadroAnualIngresos,
  generarDocumentosCobrar,
} from "@/lib/pdfGenerator";
import { apiService } from "@/services/api"

export function Reportes() {
  const { tienePermiso } = usePermisos();
  const [tipoReporte, setTipoReporte] = useState("");
  const [loading, setLoading] = useState(false);

  // Verificar permisos
  const puedeListar = tienePermiso("reportes", "listar");

  // Si no tiene permiso para listar, mostrar mensaje
  if (!puedeListar) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reportes</h1>
          <p className="text-muted-foreground">No tiene permiso para acceder a esta sección</p>
        </div>
      </div>
    );
  }
  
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

    setLoading(true);
    try {
      let data: any = null;
      
      switch (tipoReporte) {
        case "estado-cuenta":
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
        case "clientes-atrasados":
          data = await apiService.getClientesAtrasados(
            filtrosEspecificos.vencidosHasta || undefined,
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined,
            filtrosEspecificos.incluirTelefono,
            filtrosEspecificos.incluirDireccion
          );
          break;
        case "clientes-reclamo":
          const dataReclamo = await apiService.getClientesReclamo(
            filtrosEspecificos.vencidosHasta || undefined,
            filtrosEspecificos.fraccionReclamo ? parseInt(filtrosEspecificos.fraccionReclamo) : undefined,
            filtrosEspecificos.incluirTelefono,
            filtrosEspecificos.incluirDireccion
          );
          // Transformar datos al formato esperado por el PDF
          const fraccionNombre = filtrosEspecificos.fraccionReclamo 
            ? fraccionesList.find(f => f.id.toString() === filtrosEspecificos.fraccionReclamo)?.nombre || ''
            : '';
          data = {
            reclamos: dataReclamo.reclamos || dataReclamo || [],
            fechaCorte: filtrosEspecificos.vencidosHasta || new Date().toISOString().split('T')[0],
            fraccion: filtrosEspecificos.fraccionReclamo || '',
            nombreFraccion: fraccionNombre,
            fecha: filtrosEspecificos.vencidosHasta || new Date().toISOString().split('T')[0]
          };
          break;
        case "comision-vendedores":
          data = await apiService.getComisionVendedores();
          // El backend ya retorna el formato correcto
          break;
        case "saldo-fraccion":
          data = await apiService.getSaldoFraccion(
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined,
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
        case "registro-lotes":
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
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined
          );
          break;
        case "ventas-periodo":
          if (!filtrosGenerales.fechaDesde || !filtrosGenerales.fechaHasta) {
            showNotification("error", "Debe seleccionar fechas desde y hasta");
            return null;
          }
          data = await apiService.getVentasPeriodo(
            filtrosGenerales.fechaDesde,
            filtrosGenerales.fechaHasta,
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined,
            filtrosGenerales.vendedor ? parseInt(filtrosGenerales.vendedor) : undefined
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
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined,
            filtrosGenerales.estadoCuotas !== "todos" ? filtrosGenerales.estadoCuotas : undefined
          );
          break;
        case "lotes-disponibles":
          data = await apiService.getLotesDisponibles(
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined
          );
          break;
        case "consulta-transferencias":
          const clienteIdTrans = filtrosEspecificos.clienteEstado ? clientesList.find(c => 
            `${c.nombre} ${c.apellido}` === filtrosEspecificos.clienteEstado
          )?.id : undefined;
          data = await apiService.getConsultaTransferencias(
            clienteIdTrans,
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined,
            filtrosGenerales.fechaDesde || undefined,
            filtrosGenerales.fechaHasta || undefined
          );
          break;
        case "planilla-caja":
          data = await apiService.getPlanillaCaja(filtrosGenerales.fechaDesde || undefined);
          break;
        case "cobranzas-realizadas":
          if (!filtrosGenerales.fechaDesde || !filtrosGenerales.fechaHasta) {
            showNotification("error", "Debe seleccionar fechas desde y hasta");
            return null;
          }
          data = await apiService.getCobranzasRealizadas(
            filtrosGenerales.fechaDesde,
            filtrosGenerales.fechaHasta,
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined
          );
          break;
        case "consulta-vencimientos":
          const dataVencimientos = await apiService.getConsultaVencimientos(
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined,
            undefined,
            undefined,
            filtrosEspecificos.vencidosHasta || undefined
          );
          // Asegurar que los datos tengan el formato correcto
          data = {
            vencimientos: dataVencimientos.vencimientos || [],
            vencidosHasta: dataVencimientos.vencidosHasta || filtrosEspecificos.vencidosHasta || new Date().toISOString().split('T')[0],
            resumen: dataVencimientos.resumen || {
              cantidadCuotas: 0,
              totalImporte: 0,
              totalIva: 0,
              totalInteres: 0,
              totalGeneral: 0
            }
          };
          break;
        case "rendicion-propietario":
          if (!filtrosGenerales.fechaDesde || !filtrosGenerales.fechaHasta) {
            showNotification("error", "Debe seleccionar fechas desde y hasta");
            return null;
          }
          data = await apiService.getRendicionPropietario(
            filtrosGenerales.fechaDesde,
            filtrosGenerales.fechaHasta,
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined
          );
          break;
        case "presupuesto-cobranza":
          // El mes se puede obtener de fechaDesde o usar el mes actual
          const mesPresupuesto = filtrosGenerales.fechaDesde 
            ? filtrosGenerales.fechaDesde.substring(0, 7) 
            : new Date().toISOString().substring(0, 7);
          data = await apiService.getPresupuestoCobranza(
            mesPresupuesto,
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined
          );
          break;
        case "clientes-por-fraccion":
          data = await apiService.getClientesPorFraccion(
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined
          );
          break;
        case "consulta-fracciones":
          data = await apiService.getConsultaFracciones();
          break;
        case "cuadro-anual-ingresos":
          const anio = filtrosGenerales.fechaDesde 
            ? parseInt(filtrosGenerales.fechaDesde.substring(0, 4))
            : new Date().getFullYear();
          data = await apiService.getCuadroAnualIngresos(
            anio,
            filtrosGenerales.fraccion ? parseInt(filtrosGenerales.fraccion) : undefined
          );
          break;
        case "documentos-cobrar":
          data = await apiService.getDocumentosCobrar(
            filtrosEspecificos.vencidosHasta || undefined
          );
          break;
        default:
          showNotification("error", "Tipo de reporte no implementado");
          return null;
      }
      
      return data;
    } catch (error) {
      showNotification("error", "Error al cargar datos del reporte");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const generarReporte = async () => {
    // Generar reporte directamente muestra el PDF
    const data = await cargarDatosReporte();
    if (!data) return;
    
    await generarReporteConDatos(data, false);
  };

  const generarReporteConDatos = async (data: any, imprimir: boolean = false) => {
    try {
      switch (tipoReporte) {
        case "estado-cuenta":
          await generarEstadoCuenta(data);
          break;
        case "consulta-transferencias":
          await generarConsultaTransferencias(data);
          break;
        case "ventas-periodo":
          await generarVentasPeriodo(data);
          break;
        case "cobranzas-periodo":
          await generarCobranzasPeriodo(data);
          break;
        case "lotes-disponibles":
          await generarLotesDisponibles(data);
          break;
        case "saldo-fraccion":
          await generarReporteSaldoPorFraccion(data);
          break;
        case "comparativo-cobranza":
          await generarComparativoCobranza(data);
          break;
        case "clientes-reclamo":
          await generarListadoReclamo(data);
          break;
        case "comision-vendedores":
          await generarLiquidacionComision(data);
          break;
        case "clientes-atrasados":
          await generarClientesAtrasados(data);
          break;
        case "registro-lotes":
          await generarRegistroLotes(data);
          break;
        case "planilla-caja":
          await generarPlanillaCajaReporte(data);
          break;
        case "cobranzas-realizadas":
          await generarCobranzasRealizadas(data);
          break;
        case "consulta-vencimientos":
          await generarConsultaVencimientos(data);
          break;
        case "rendicion-propietario":
          await generarRendicionPropietario(data);
          break;
        case "presupuesto-cobranza":
          await generarPresupuestoCobranza(data);
          break;
        case "clientes-por-fraccion":
          await generarClientesPorFraccion(data);
          break;
        case "consulta-fracciones":
          await generarConsultaFracciones(data);
          break;
        case "cuadro-anual-ingresos":
          await generarCuadroAnualIngresos(data);
          break;
        case "documentos-cobrar":
          await generarDocumentosCobrar(data);
          break;
        default:
          alert("Seleccione un tipo de reporte");
      }
    } catch (error) {
      alert("Error al generar el reporte");
    }
  };


  return (
    <div className="space-y-6">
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
            <Label htmlFor="tipoReporte">Tipo de Reporte *</Label>
            <Select value={tipoReporte} onValueChange={setTipoReporte}>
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
                <SelectItem value="cobranzas-realizadas">
                  Cobranzas Realizadas
                </SelectItem>
                <SelectItem value="consulta-vencimientos">
                  Consulta de Vencimientos
                </SelectItem>
                <SelectItem value="rendicion-propietario">
                  Planilla General de Rendición al Propietario
                </SelectItem>
                <SelectItem value="presupuesto-cobranza">
                  Presupuesto de Cobranza
                </SelectItem>
                <SelectItem value="clientes-por-fraccion">
                  Clientes por Fracción
                </SelectItem>
                <SelectItem value="consulta-fracciones">
                  Consulta de Fracciones
                </SelectItem>
                <SelectItem value="cuadro-anual-ingresos">
                  Cuadro Anual de Ingresos
                </SelectItem>
                <SelectItem value="documentos-cobrar">
                  Documentos a cobrar
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fechaDesde">Fecha Desde</Label>
              <Input 
                id="fechaDesde" 
                type="date" 
                value={filtrosGenerales.fechaDesde}
                onChange={(e) => setFiltrosGenerales({...filtrosGenerales, fechaDesde: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fechaHasta">Fecha Hasta</Label>
              <Input 
                id="fechaHasta" 
                type="date" 
                value={filtrosGenerales.fechaHasta}
                onChange={(e) => setFiltrosGenerales({...filtrosGenerales, fechaHasta: e.target.value})}
              />
            </div>
          </div>
<div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="fraccion">Fracción</Label>
            <Select value={filtrosGenerales.fraccion} onValueChange={(val) => setFiltrosGenerales({...filtrosGenerales, fraccion: val})}>
              <SelectTrigger id="fraccion">
                <SelectValue placeholder="Seleccione una Fracción" />
              </SelectTrigger>
              <SelectContent>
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
</div>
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
              <Label htmlFor="clienteEstado">Cliente *</Label>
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

      {tipoReporte === "clientes-reclamo" && (
        <Card>
          <CardHeader>
            <CardTitle>Parámetros: Clientes para Reclamo</CardTitle>
            <CardDescription>
              Configuración para listado de clientes morosos
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="vencidosHasta">Vencidos hasta</Label>
              <Input 
                id="vencidosHasta" 
                type="date" 
                value={filtrosEspecificos.vencidosHasta}
                onChange={(e) => setFiltrosEspecificos({...filtrosEspecificos, vencidosHasta: e.target.value})}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fraccionReclamo">Fracción</Label>
              <Select value={filtrosEspecificos.fraccionReclamo} onValueChange={(val) => setFiltrosEspecificos({...filtrosEspecificos, fraccionReclamo: val})}>
                <SelectTrigger id="fraccionReclamo">
                  <SelectValue placeholder="Todas las fracciones" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Todas</SelectItem>
                  {fraccionesList.map((fraccion) => (
                    <SelectItem key={fraccion.id} value={fraccion.id.toString()}>
                      {fraccion.numero} - {fraccion.nombre || ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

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

      {tipoReporte === "comision-vendedores" && (
        <Card>
          <CardHeader>
            <CardTitle>Parámetros: Comisión de Vendedores</CardTitle>
            <CardDescription>
              Configuración para reporte de comisiones
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Agrupar por</Label>
              <RadioGroup value={filtrosEspecificos.agruparPor} onValueChange={(val) => setFiltrosEspecificos({...filtrosEspecificos, agruparPor: val})}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="vendedor" id="porVendedor" />
                  <Label htmlFor="porVendedor">Vendedor</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="fraccion" id="porFraccion" />
                  <Label htmlFor="porFraccion">Fracción</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="mes" id="porMes" />
                  <Label htmlFor="porMes">Mes</Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox id="desgloseCuota" />
                <Label htmlFor="desgloseCuota">
                  Mostrar desglose por cuota
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="comisionesPendientes" />
                <Label htmlFor="comisionesPendientes">
                  Incluir comisiones pendientes
                </Label>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {(tipoReporte === "consulta-vencimientos" || tipoReporte === "documentos-cobrar") && (
        <Card>
          <CardHeader>
            <CardTitle>Parámetros: {tipoReporte === "consulta-vencimientos" ? "Consulta de Vencimientos" : "Documentos a cobrar"}</CardTitle>
            <CardDescription>
              Configuración para {tipoReporte === "consulta-vencimientos" ? "consulta de vencimientos" : "documentos pendientes"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="vencidosHastaVenc">Vencidos hasta</Label>
              <Input 
                id="vencidosHastaVenc" 
                type="date" 
                value={filtrosEspecificos.vencidosHasta}
                onChange={(e) => setFiltrosEspecificos({...filtrosEspecificos, vencidosHasta: e.target.value})}
              />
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
