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
import { FileText, Printer, Download } from "lucide-react";
import {
  generarEstadoCuenta,
  generarClientesAtrasados,
  generarLiquidacionComision,
  generarRegistroLotes,
  generarListadoReclamo,
  generarComparativoCobranza,
  generarConsultaTransferencias,
  generarReporteSaldoPorFraccion,
} from "@/lib/pdfGenerator";
import {
  mockEstadoCuentaData,
  mockClientesAtrasadosData,
  mockLiquidacionComisionData,
  mockRegistroLotesData,
  mockListadoReclamoData,
  mockConsultaTransferenciasData,
  mockReporteSaldoPorFraccionData,
  mockComparativoCobranzaData,
} from "@/lib/mockData";

export function Reportes() {
  const [tipoReporte, setTipoReporte] = useState("");

  const generarReporte = () => {
    switch (tipoReporte) {
      case "estado-cuenta":
        generarEstadoCuenta(mockEstadoCuentaData);
        break;
      case "clientes-reclamo":
        generarListadoReclamo(mockListadoReclamoData);
        break;
      case "comision-vendedores":
        generarLiquidacionComision(mockLiquidacionComisionData);
        break;
      case "clientes-atrasados":
        generarClientesAtrasados(mockClientesAtrasadosData);
        break;
      case "registro-lotes":
        generarRegistroLotes(mockRegistroLotesData);
        break;
      case "consulta-transferencias":
        generarConsultaTransferencias(mockConsultaTransferenciasData);
        break;
      case "saldo-por-fraccion":
        generarReporteSaldoPorFraccion(mockReporteSaldoPorFraccionData);
        break;
      case "comparativo-cobranza":
        generarComparativoCobranza(mockComparativoCobranzaData);
        break;
      default:
        alert("Seleccione un tipo de reporte");
    }
  };

  return (
    <div className="space-y-6">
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
                <SelectItem value="comparativo-cobranza">
                  Comparativo: Cobranza ideal vs real
                </SelectItem>
                <SelectItem value="consulta-transferencias">
                  Consulta de Transferencias
                </SelectItem>
                <SelectItem value="saldo-por-fraccion">
                  Saldo por Fracción
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fechaDesde">Fecha Desde</Label>
              <Input id="fechaDesde" type="date" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fechaHasta">Fecha Hasta</Label>
              <Input id="fechaHasta" type="date" />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Fracciones</Label>
            <div className="grid grid-cols-3 gap-2">
              <div className="flex items-center space-x-2">
                <Checkbox id="fraccion1" />
                <Label htmlFor="fraccion1">Fracción 1</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="fraccion2" />
                <Label htmlFor="fraccion2">Fracción 2</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="fraccion3" />
                <Label htmlFor="fraccion3">Fracción 3</Label>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="vendedores">Vendedores</Label>
            <div className="flex items-center gap-2">
              <Checkbox id="todosVendedores" />
              <Label htmlFor="todosVendedores">Todos</Label>
            </div>
            <Select>
              <SelectTrigger id="vendedores">
                <SelectValue placeholder="Seleccionar vendedores" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Juan Pérez</SelectItem>
                <SelectItem value="2">María González</SelectItem>
                <SelectItem value="3">Carlos Rodríguez</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="estado">Estado</Label>
            <Select>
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
              <Input
                id="clienteEstado"
                placeholder="Buscar cliente..."
                list="clientes"
              />
              <datalist id="clientes">
                <option value="Juan Pérez" />
                <option value="María González" />
                <option value="Carlos Rodríguez" />
              </datalist>
            </div>

            <div className="space-y-2">
              <Label>Incluir</Label>
              <RadioGroup defaultValue="todas">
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
              <Input id="vencidosHasta" type="date" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fraccionReclamo">Fracción</Label>
              <Select>
                <SelectTrigger id="fraccionReclamo">
                  <SelectValue placeholder="Todas las fracciones" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  <SelectItem value="1">Fracción 1</SelectItem>
                  <SelectItem value="2">Fracción 2</SelectItem>
                  <SelectItem value="3">Fracción 3</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <Label>Incluir en el reporte</Label>
              <div className="flex items-center space-x-2">
                <Checkbox id="incluirTelefono" defaultChecked />
                <Label htmlFor="incluirTelefono">Teléfono</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox id="incluirDireccion" defaultChecked />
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
              <RadioGroup defaultValue="vendedor">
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

      <Card>
        <CardHeader>
          <CardTitle>Vista Previa y Acciones</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox id="vistaPrevia" defaultChecked />
              <Label htmlFor="vistaPrevia">
                Vista previa antes de imprimir
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="incluirTotales" defaultChecked />
              <Label htmlFor="incluirTotales">
                Incluir totales por sección
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="exportarFormato" defaultChecked />
              <Label htmlFor="exportarFormato">
                Exportar con logos y formato
              </Label>
            </div>
          </div>

          <div className="flex gap-2 pt-4">
            <Button className="flex-1" onClick={generarReporte}>
              <FileText className="mr-2 h-4 w-4" />
              Generar Reporte
            </Button>
            <Button variant="outline" onClick={generarReporte}>
              <Printer className="mr-2 h-4 w-4" />
              Imprimir
            </Button>
            <Button variant="outline" onClick={generarReporte}>
              <Download className="mr-2 h-4 w-4" />
              Exportar PDF
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
