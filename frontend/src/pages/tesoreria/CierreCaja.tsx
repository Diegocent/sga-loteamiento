"use client";

import { useState } from "react";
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
import { mockPagos } from "@/lib/mockData";
import type { CierreCaja as CierreCajaType } from "@/types";
import {
  Calendar,
  Clock,
  FileText,
  Printer,
  Lock,
  CheckCircle2,
} from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export function CierreCaja() {
  const { user } = useAuthStore();
  const { cierres, ultimoCierre, agregarCierre, marcarComoImpreso } =
    useCierreCajaStore();
  const [observaciones, setObservaciones] = useState("");
  const [mostrarExito, setMostrarExito] = useState(false);

  const esAdministrador = user?.nivelAcceso === 1;

  // Calcular totales de cobranzas pendientes de cierre
  const calcularTotales = () => {
    const fechaUltimoCierre = ultimoCierre?.fechaCierre;
    const cobranzasPendientes = mockPagos.filter((pago: any) => {
      if (!fechaUltimoCierre) return true;
      return new Date(pago.fecha) > new Date(fechaUltimoCierre);
    });

    const total = cobranzasPendientes.reduce(
      (sum: number, pago: any) => sum + pago.total,
      0
    );
    return {
      cantidad: cobranzasPendientes.length,
      total,
      cobranzas: cobranzasPendientes,
    };
  };

  const totales = calcularTotales();

  const ejecutarCierre = () => {
    if (!esAdministrador) {
      alert("Solo los administradores pueden realizar el cierre de caja");
      return;
    }

    const ahora = new Date();
    const numeroPlanilla = cierres.length + 1;

    const nuevoCierre: CierreCajaType = {
      id: `cierre-${Date.now()}`,
      numeroPlanilla,
      fechaCierre: ahora,
      horaCierre: format(ahora, "HH:mm:ss"),
      usuarioId: user?.id || "",
      usuarioNombre: user?.nombre || "",
      totalCobranzas: totales.total,
      cantidadCobranzas: totales.cantidad,
      observaciones,
      impreso: false,
    };

    agregarCierre(nuevoCierre);
    setMostrarExito(true);
    setObservaciones("");

    setTimeout(() => setMostrarExito(false), 5000);
  };

  const imprimirPlanilla = (cierre: CierreCajaType) => {
    if (!esAdministrador) {
      alert("Solo los administradores pueden imprimir la planilla de caja");
      return;
    }

    // Filtrar cobranzas del cierre
    const fechaCierre = new Date(cierre.fechaCierre);
    const cierreAnterior = cierres[cierres.indexOf(cierre) - 1];
    const fechaCierreAnterior = cierreAnterior
      ? new Date(cierreAnterior.fechaCierre)
      : null;

    const cobranzasDelCierre = mockPagos.filter((pago: any) => {
      const fechaPago = new Date(pago.fecha);
      if (fechaCierreAnterior) {
        return fechaPago > fechaCierreAnterior && fechaPago <= fechaCierre;
      }
      return fechaPago <= fechaCierre;
    });

    generarPlanillaCaja(cierre, cobranzasDelCierre);
    marcarComoImpreso(cierre.id);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Cierre de Caja</h1>
        <p className="text-muted-foreground">
          Gestión de cierres diarios y planillas de caja
        </p>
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

        {/* Panel de Historial de Cierres */}
        <Card>
          <CardHeader>
            <CardTitle>Historial de Cierres</CardTitle>
            <CardDescription>
              Cierres realizados y planillas disponibles
            </CardDescription>
          </CardHeader>
          <CardContent>
            {cierres.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No hay cierres registrados</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[500px] overflow-y-auto">
                {[...cierres].reverse().map((cierre) => (
                  <div
                    key={cierre.id}
                    className="rounded-lg border p-4 space-y-2 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        Planilla N° {cierre.numeroPlanilla}
                      </span>
                      {cierre.impreso && (
                        <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                          Impreso
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Fecha:</span>
                        <p className="font-medium">
                          {format(new Date(cierre.fechaCierre), "dd/MM/yyyy")}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Hora:</span>
                        <p className="font-medium">{cierre.horaCierre}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">
                          Cobranzas:
                        </span>
                        <p className="font-medium">
                          {cierre.cantidadCobranzas}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Total:</span>
                        <p className="font-medium">
                          ₲ {cierre.totalCobranzas.toLocaleString("es-PY")}
                        </p>
                      </div>
                    </div>

                    <div className="text-sm">
                      <span className="text-muted-foreground">Usuario:</span>
                      <p className="font-medium">{cierre.usuarioNombre}</p>
                    </div>

                    {cierre.observaciones && (
                      <div className="text-sm">
                        <span className="text-muted-foreground">
                          Observaciones:
                        </span>
                        <p className="text-xs mt-1">{cierre.observaciones}</p>
                      </div>
                    )}

                    <Button
                      onClick={() => imprimirPlanilla(cierre)}
                      disabled={!esAdministrador}
                      variant="outline"
                      size="sm"
                      className="w-full mt-2"
                    >
                      <Printer className="mr-2 h-4 w-4" />
                      Imprimir Planilla
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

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
