"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAuthStore } from "@/store/authStore";
import { useCierreCajaStore } from "@/store/cierreCajaStore";
import { generarPlanillaCaja } from "@/lib/pdfGenerator";
import type { CierreCaja as CierreCajaType } from "@/types";
import { apiService } from "@/services/api";
import {
  Calendar,
  Clock,
  FileText,
  Printer,
  Lock,
  CheckCircle2,
  Plus,
  AlertCircle,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { AppDataGrid } from "@/components/AppDataGrid";
import type { GridColDef } from "@mui/x-data-grid";
import { formatCurrency } from "@/lib/utils";
import { parseLocalDate } from "@/lib/utils";
import { usePermisos } from "@/hooks/usePermisos";
import { AccesoDenegado } from "@/components/AccesoDenegado";
import { getApiErrorMessage } from "@/lib/apiError";
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog";

export function CierreCaja() {
  const { user } = useAuthStore();
  const { obtenerPermisosPantalla, loading: permisosLoading } = usePermisos();
  const { cierres, ultimoCierre, agregarCierre, marcarComoImpreso } =
    useCierreCajaStore();
  const [observaciones, setObservaciones] = useState("");
  const [mostrarExito, setMostrarExito] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [cierresData, setCierresData] = useState<any[]>([]);
  const [pendientesResumen, setPendientesResumen] = useState({
    cantidad: 0,
    total: 0,
    totalIva: 0,
    totalInteres: 0,
  });
  const [loading, setLoading] = useState(false);
  const [confirmCierreOpen, setConfirmCierreOpen] = useState(false);
  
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

  // Obtener permisos de cierre-caja
  const permisosCierreCaja = obtenerPermisosPantalla("cierre-caja");

  // Usuario cargado
  const esAdministrador = user?.nivel_acceso === 1;

  const cierresColumns: GridColDef[] = [
    { field: "numeroPlanilla", headerName: "N° Planilla", width: 120, flex: 0.8 },
    { 
      field: "fechaCierre", 
      headerName: "Fecha", 
      width: 120, 
      flex: 0.9,
      renderCell: (params: any) => {
        let fecha: Date | null = null;
        if (params.value instanceof Date) fecha = params.value;
        else if (params.value && typeof params.value === "string") fecha = parseLocalDate(params.value);
        else if (params.row.fecha_cierre) fecha = parseLocalDate(params.row.fecha_cierre);
        
        if (!fecha || isNaN(fecha.getTime())) {
          return <span>-</span>;
        }
        
        try {
          return <span>{format(fecha, "dd/MM/yyyy")}</span>;
        } catch (error) {
          return <span>-</span>;
        }
      },
    },
    { 
      field: "horaCierre", 
      headerName: "Hora", 
      width: 100, 
      flex: 0.7 
    },
    { 
      field: "cantidadCobranzas", 
      headerName: "Cant. Cobranzas", 
      width: 130, 
      flex: 1 
    },
    {
      field: "totalCobranzas",
      headerName: "Total",
      width: 150,
      flex: 1,
      renderCell: (params: any) => {
        const valor = params.value || params.row.total_cobranzas || 0;
        return <span>{formatCurrency(valor)}</span>;
      },
    },
    { field: "usuarioNombre", headerName: "Usuario", width: 150, flex: 1 },
    {
      field: "actions",
      headerName: "Acciones",
      width: 150,
      renderCell: (params: any) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => imprimirPlanilla(params.row)}
          disabled={!esAdministrador && !permisosCierreCaja.agregar}
        >
          <Printer className="h-4 w-4" />
        </Button>
      ),
    },
  ];

  const totales = {
    cantidad: pendientesResumen.cantidad,
    total: pendientesResumen.total,
  };

  // Calcular el siguiente número de planilla basado en los datos del backend
  // Usar useMemo para recalcular cuando cierresData cambie
  const siguienteNumeroPlanilla = useMemo(() => {
    if (cierresData.length === 0) return 1;
    const numerosPlanilla = cierresData
      .map((c: any) => c.numero_planilla)
      .filter((num: number | null | undefined) => num != null && num > 0);
    if (numerosPlanilla.length === 0) return 1;
    return Math.max(...numerosPlanilla) + 1;
  }, [cierresData]);

  // Cargar cobranzas pendientes, cierres y último cierre
  useEffect(() => {
    if (!permisosCierreCaja.listar || permisosLoading) return; // No cargar datos si no tiene permiso
    const cargarDatos = async () => {
      try {
        setLoading(true);
        const pendientesResp = (await apiService.getCobranzasPendientesCierre()) as any;
        setPendientesResumen({
          cantidad: pendientesResp.cantidad || 0,
          total: pendientesResp.total_cobrado || 0,
          totalIva: pendientesResp.total_iva || 0,
          totalInteres: pendientesResp.total_interes || 0,
        });

        // Cargar cierres desde el backend
        const cierresBackend = (await apiService.getCierres()) as any[];
        setCierresData(cierresBackend || []);
      } catch (error) {
        setCierresData([]);
      } finally {
        setLoading(false);
      }
    };

    cargarDatos();
  }, [mostrarExito, permisosCierreCaja.listar, permisosLoading]);

  const ejecutarCierre = async () => {
    if (!esAdministrador && !permisosCierreCaja.agregar) {
      showNotification("error", "No tiene permiso para realizar el cierre de caja");
      return;
    }

    try {
      setLoading(true);
      const response = await apiService.createCierre({
        observaciones,
      }) as any;

      // Verificar que la respuesta tenga la estructura esperada
      if (!response || !response.cierre) {
        throw new Error("Respuesta inválida del servidor");
      }

      const nuevoCierre = response.cierre;

      // Actualizar el store local si es necesario
      agregarCierre({
        id: nuevoCierre.id.toString(),
        numeroPlanilla: nuevoCierre.numero_planilla,
        fechaCierre: new Date(nuevoCierre.fecha_cierre),
        horaCierre: format(new Date(nuevoCierre.fecha_cierre), "HH:mm:ss"),
        usuarioId: nuevoCierre.usuario_id?.toString() || "",
        usuarioNombre: user?.nombre || "",
        totalCobranzas: nuevoCierre.total_cobranzas,
        cantidadCobranzas: nuevoCierre.cantidad_recibos,
        observaciones: nuevoCierre.observaciones || "",
        impreso: false,
      });

      setMostrarExito(true);
      setObservaciones("");
      setShowForm(false);

      // Recargar datos después de un pequeño delay para asegurar que el backend haya procesado
      setTimeout(async () => {
        try {
          const cierresBackend = (await apiService.getCierres()) as any[];
          setCierresData(cierresBackend);
          const pendientesResp = (await apiService.getCobranzasPendientesCierre()) as any;
          setPendientesResumen({
            cantidad: pendientesResp.cantidad || 0,
            total: pendientesResp.total_cobrado || 0,
            totalIva: pendientesResp.total_iva || 0,
            totalInteres: pendientesResp.total_interes || 0,
          });
        } catch (error) {
          // Error al recargar datos
        }
      }, 500);

      setTimeout(() => setMostrarExito(false), 5000);
    } catch (error: unknown) {
      const errorMessage = getApiErrorMessage(error, "Error al ejecutar el cierre de caja");
      showNotification("error", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const imprimirPlanilla = async (cierre: CierreCajaType) => {
    if (!esAdministrador && !permisosCierreCaja.agregar) {
      showNotification("error", "No tiene permiso para imprimir la planilla de caja");
      return;
    }

    // Obtener cobranzas del cierre desde el backend
    try {
      const planillaData = (await apiService.getPlanilla(cierre.numeroPlanilla)) as any;
      
      // Mapear datos del backend al formato esperado por la función
      const cierreMapeado = {
        numeroPlanilla: planillaData.cierre.numero_planilla,
        fechaCierre: planillaData.cierre.fecha_cierre,
        horaCierre: format(new Date(planillaData.cierre.fecha_cierre), "HH:mm:ss"),
        usuarioNombre: planillaData.cierre.usuario || "Usuario",
        cantidadCobranzas: planillaData.cierre.cantidad_recibos,
        totalCobranzas: planillaData.cierre.total_cobranzas,
        observaciones: planillaData.cierre.observaciones || "",
      };
      
      // Mapear cobranzas del backend al formato esperado
      const cobranzasMapeadas = (planillaData.cobranzas || []).map((c: any) => ({
        fecha: c.fecha_cobro,
        clienteId: c.cliente_id || c.cliente_nombre || "",
        clienteNombre: c.cliente_nombre || `Cliente ${c.cliente_id || ""}`,
        ventaId: c.venta_id || "",
        numeroVenta: c.numero_venta || "",
        concepto: c.concepto || "",
        cuotaId: c.cuota_id || "",
        cuotaNumero: c.cuota_numero || "",
        importeCuota: c.importe_cuota || 0,
        iva: c.iva_cobrado || 0,
        interes: c.interes_cobrado || 0,
        total: c.total_cobrado || 0,
      }));
      
      await generarPlanillaCaja(cierreMapeado, cobranzasMapeadas);
      marcarComoImpreso(cierre.id);
    } catch (error: any) {
      showNotification("error", `Error al obtener la planilla: ${error?.message || "Error desconocido"}`);
    }
  };

  // Mostrar loading mientras verificamos permisos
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

  // Si no tiene permiso para listar, mostrar mensaje
  if (!permisosCierreCaja.listar) {
    return <AccesoDenegado />;
  }

  return (
    <div className="space-y-6">
      <ConfirmActionDialog
        open={confirmCierreOpen}
        onOpenChange={(open) => {
          if (!open) setConfirmCierreOpen(false);
        }}
        title="Confirmar cierre de caja"
        description={`¿Está seguro de que desea finalizar el cierre de caja?\n\nSe incluirán ${totales.cantidad} cobranza(s) por un total de ₲ ${totales.total.toLocaleString("es-PY")}.`}
        confirmLabel="Sí, finalizar cierre"
        cancelLabel="Cancelar"
        loading={loading}
        onConfirm={ejecutarCierre}
      />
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Cierre de Caja</h1>
          <p className="text-muted-foreground">
            Gestión de cierres diarios y planillas de caja
          </p>
        </div>
      </div>

      {!esAdministrador && !permisosCierreCaja.agregar && (
        <Alert>
          <Lock className="h-4 w-4" />
          <AlertDescription>
            No tiene permiso para realizar cierres de caja. Contacte al administrador para solicitar acceso.
          </AlertDescription>
        </Alert>
      )}

      {mostrarExito && (
        <Alert className="border-green-500 bg-green-50">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-600">
            Cierre de caja realizado exitosamente. Planilla N°{" "}
            {cierres[cierres.length - 1]?.numeroPlanilla} generada.
          </AlertDescription>
        </Alert>
      )}

      {!showForm ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Lista de Cierres de Caja</CardTitle>
            <Button 
              onClick={() => setShowForm(true)} 
              disabled={!esAdministrador && !permisosCierreCaja.agregar}
            >
              <Plus className="mr-2 h-4 w-4" />
              Nuevo Cierre
            </Button>
          </CardHeader>
          <CardContent>
            <div style={{ height: 500, width: "100%" }}>
              <AppDataGrid
                rows={cierresData.map((c: any) => {
                  // Asegurar que la fecha se parse correctamente
                  let fechaCierre: Date | null = null;
                  const fechaString = c.fecha_cierre;
                  
                  if (fechaString) {
                    try {
                      fechaCierre = fechaString instanceof Date 
                        ? fechaString 
                        : new Date(fechaString);
                      // Validar que la fecha sea válida
                      if (isNaN(fechaCierre.getTime())) {
                        fechaCierre = null;
                      }
                    } catch (error) {
                      fechaCierre = null;
                    }
                  }
                  
                  return {
                    ...c,
                    numeroPlanilla: c.numero_planilla || null,
                    fechaCierre: fechaCierre || fechaString, // Mantener Date o string como fallback
                    fecha_cierre: fechaString, // Mantener el string original también
                    horaCierre: fechaCierre ? format(fechaCierre, "HH:mm:ss") : "",
                    cantidadCobranzas: c.cantidad_recibos || 0,
                    totalCobranzas: c.total_cobranzas || 0,
                    usuarioNombre: c.usuario || "Usuario", // Usar el usuario del backend
                    impreso: false, // Se puede agregar este campo al backend si es necesario
                  };
                })}
                columns={cierresColumns}
                disableRowSelectionOnClick
                loading={loading}
                getRowId={(row) => row.id}
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-semibold">Nuevo Cierre de Caja</h2>
            </div>
            <Button variant="outline" onClick={() => setShowForm(false)}>
              Cancelar
            </Button>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Panel de Nuevo Cierre */}
            <Card>
          <CardHeader>
            <CardTitle>Nuevo Cierre de Caja</CardTitle>
            <CardDescription>
              Ejecutar cierre del período actual
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Información del último cierre */}
            {ultimoCierre && (
              <div className="rounded-lg border bg-muted/50 p-4 space-y-2">
                <h3 className="font-semibold text-sm">
                  Último Cierre Realizado
                </h3>
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span>
                    {format(
                      new Date(ultimoCierre.fechaCierre),
                      "dd 'de' MMMM 'de' yyyy",
                      {
                        locale: es,
                      }
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span>{ultimoCierre.horaCierre}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span>Planilla N° {ultimoCierre.numeroPlanilla}</span>
                </div>
              </div>
            )}

            {/* Información del cierre actual */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Fecha y Hora Actual</Label>
                <span className="text-sm font-medium">
                  {format(new Date(), "dd/MM/yyyy HH:mm:ss")}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <Label>Número de Planilla</Label>
                <span className="text-sm font-medium">
                  N° {siguienteNumeroPlanilla}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <Label>Cobranzas Pendientes</Label>
                <span className="text-sm font-medium">{totales.cantidad}</span>
              </div>

              <div className="flex items-center justify-between">
                <Label>Total a Cerrar</Label>
                <span className="text-lg font-bold text-primary">
                  ₲ {totales.total.toLocaleString("es-PY")}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="observaciones">Observaciones</Label>
              <Textarea
                id="observaciones"
                placeholder="Notas adicionales sobre el cierre..."
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                rows={3}
                disabled={!esAdministrador && !permisosCierreCaja.agregar}
              />
            </div>

            <Button
              onClick={() => setConfirmCierreOpen(true)}
              disabled={(!esAdministrador && !permisosCierreCaja.agregar) || totales.cantidad === 0}
              className="w-full"
              size="lg"
            >
              <FileText className="mr-2 h-4 w-4" />
              Ejecutar Cierre de Caja
            </Button>

            {totales.cantidad === 0 && (
              <p className="text-sm text-muted-foreground text-center">
                No hay cobranzas pendientes de cierre
              </p>
            )}
          </CardContent>
        </Card>
          </div>
        </div>
      )}

      {/* Información adicional */}
      <Card>
        <CardHeader>
          <CardTitle>Información sobre Cierre de Caja</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            • El cierre de caja registra todas las cobranzas realizadas desde el
            último cierre hasta el momento actual.
          </p>
          <p>
            • Una vez ejecutado el cierre, las cobranzas posteriores no se
            incluirán en ese período.
          </p>
          <p>
            • La planilla de caja se imprime típicamente al día siguiente por la
            mañana y se utiliza como base para el depósito bancario.
          </p>
          <p>
            • Solo los usuarios con nivel de Administrador pueden realizar
            cierres e impresiones.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
