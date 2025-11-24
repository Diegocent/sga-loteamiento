"use client";

import { useState, useEffect } from "react";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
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
} from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { esGridLocale } from "@/lib/gridLocale";

export function CierreCaja() {
  const { user } = useAuthStore();
  const { cierres, ultimoCierre, agregarCierre, marcarComoImpreso } =
    useCierreCajaStore();
  const [observaciones, setObservaciones] = useState("");
  const [mostrarExito, setMostrarExito] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [cierresData, setCierresData] = useState<any[]>([]);

  const esAdministrador = user?.nivelAcceso === 1;

  const cierresColumns: GridColDef[] = [
    { field: "numeroPlanilla", headerName: "N° Planilla", width: 120, flex: 0.8 },
    { 
      field: "fechaCierre", 
      headerName: "Fecha", 
      width: 120, 
      flex: 0.9,
      valueFormatter: (params: any) => {
        if (!params.value) return "";
        return format(new Date(params.value), "dd/MM/yyyy");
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
      valueFormatter: (params: any) => 
        `₲ ${params.value?.toLocaleString("es-PY") || "0"}`,
    },
    { field: "usuarioNombre", headerName: "Usuario", width: 150, flex: 1 },
    {
      field: "impreso",
      headerName: "Estado",
      width: 100,
      flex: 0.7,
      renderCell: (params: any) => (
        <span className={params.value ? "text-green-600" : "text-muted-foreground"}>
          {params.value ? "Impreso" : "Pendiente"}
        </span>
      ),
    },
    {
      field: "actions",
      headerName: "Acciones",
      width: 150,
      renderCell: (params: any) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => imprimirPlanilla(params.row)}
          disabled={!esAdministrador}
        >
          <Printer className="h-4 w-4" />
        </Button>
      ),
    },
  ];

  const [cobranzasPendientes, setCobranzasPendientes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Calcular totales de cobranzas pendientes de cierre
  const calcularTotales = () => {
    const total = cobranzasPendientes.reduce(
      (sum: number, cob: any) => sum + (cob.total_cobrado || 0),
      0
    );
    return {
      cantidad: cobranzasPendientes.length,
      total,
      cobranzas: cobranzasPendientes,
    };
  };

  const totales = calcularTotales();

  // Cargar cobranzas pendientes, cierres y último cierre
  useEffect(() => {
    const cargarDatos = async () => {
      try {
        setLoading(true);
        // Obtener todas las cobranzas
        const todasCobranzas = (await apiService.getCobranzas()) as any[];
        
        // Filtrar cobranzas sin cierre (cierre_caja_id es null)
        const pendientes = todasCobranzas.filter(
          (cob: any) => !cob.cierre_caja_id
        );
        
        setCobranzasPendientes(pendientes);

        // Cargar cierres desde el backend
        const cierresBackend = (await apiService.getCierres()) as any[];
        setCierresData(cierresBackend);
      } catch (error) {
        console.error("Error cargando datos:", error);
      } finally {
        setLoading(false);
      }
    };

    cargarDatos();
  }, [mostrarExito]);

  const ejecutarCierre = async () => {
    if (!esAdministrador) {
      alert("Solo los administradores pueden realizar el cierre de caja");
      return;
    }

    try {
      setLoading(true);
      const nuevoCierre = (await apiService.createCierre({
        observaciones,
      })) as any;

      // Actualizar el store local si es necesario
      agregarCierre({
        id: nuevoCierre.cierre.id.toString(),
        numeroPlanilla: nuevoCierre.cierre.numero_planilla,
        fechaCierre: new Date(nuevoCierre.cierre.fecha_cierre),
        horaCierre: format(new Date(nuevoCierre.cierre.fecha_cierre), "HH:mm:ss"),
        usuarioId: nuevoCierre.cierre.usuario_id?.toString() || "",
        usuarioNombre: user?.nombre || "",
        totalCobranzas: nuevoCierre.cierre.total_cobranzas,
        cantidadCobranzas: nuevoCierre.cierre.cantidad_recibos,
        observaciones: nuevoCierre.cierre.observaciones || "",
        impreso: false,
      });

      setMostrarExito(true);
      setObservaciones("");
      setShowForm(false);

      // Recargar datos
      const cierresBackend = (await apiService.getCierres()) as any[];
      setCierresData(cierresBackend);
      const todasCobranzas = (await apiService.getCobranzas()) as any[];
      const pendientes = todasCobranzas.filter(
        (cob: any) => !cob.cierre_caja_id
      );
      setCobranzasPendientes(pendientes);

      setTimeout(() => setMostrarExito(false), 5000);
    } catch (error) {
      console.error("Error ejecutando cierre:", error);
      alert("Error al ejecutar el cierre de caja");
    } finally {
      setLoading(false);
    }
  };

  const imprimirPlanilla = async (cierre: CierreCajaType) => {
    if (!esAdministrador) {
      alert("Solo los administradores pueden imprimir la planilla de caja");
      return;
    }

    // Obtener cobranzas del cierre desde el backend
    try {
      const planillaData = (await apiService.getPlanilla(cierre.numeroPlanilla)) as any;
      generarPlanillaCaja(planillaData.cierre, planillaData.cobranzas);
      marcarComoImpreso(cierre.id);
    } catch (error) {
      console.error("Error obteniendo planilla:", error);
      alert("Error al obtener la planilla");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Cierre de Caja</h1>
          <p className="text-muted-foreground">
            Gestión de cierres diarios y planillas de caja
          </p>
        </div>
      </div>

      {!esAdministrador && (
        <Alert>
          <Lock className="h-4 w-4" />
          <AlertDescription>
            Solo los usuarios con nivel de Administrador pueden realizar cierres
            de caja e imprimir planillas.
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
              disabled={!esAdministrador}
            >
              <Plus className="mr-2 h-4 w-4" />
              Nuevo Cierre
            </Button>
          </CardHeader>
          <CardContent>
            <div style={{ height: 500, width: "100%" }}>
              <DataGrid
                rows={cierresData.map((c: any) => ({
                  ...c,
                  fechaCierre: c.fecha_cierre,
                  horaCierre: format(new Date(c.fecha_cierre), "HH:mm:ss"),
                  cantidadCobranzas: c.cantidad_recibos,
                  totalCobranzas: c.total_cobranzas,
                  usuarioNombre: "Usuario", // Se puede mejorar obteniendo datos de la relación
                  impreso: false, // Se puede agregar este campo al backend si es necesario
                }))}
                columns={cierresColumns}
                pageSizeOptions={[10, 25, 50]}
                disableRowSelectionOnClick
                localeText={esGridLocale}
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
                  N° {cierres.length + 1}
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
                disabled={!esAdministrador}
              />
            </div>

            <Button
              onClick={ejecutarCierre}
              disabled={!esAdministrador || totales.cantidad === 0}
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
