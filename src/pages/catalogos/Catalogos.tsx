"use client";

import { useState } from "react";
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

const mockFracciones = [
  {
    id: 1,
    numero: "1",
    nombre: "Fracción Norte",
    distrito: "Asunción",
    numeroLotes: 120,
  },
  {
    id: 2,
    numero: "2",
    nombre: "Fracción Sur",
    distrito: "Lambaré",
    numeroLotes: 85,
  },
  {
    id: 3,
    numero: "3",
    nombre: "Fracción Este",
    distrito: "San Lorenzo",
    numeroLotes: 95,
  },
  {
    id: 4,
    numero: "10",
    nombre: "María Emilia III",
    distrito: "San Bernardino",
    numeroLotes: 30,
  },
];

const clientesColumns: GridColDef[] = [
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

const mockClientes = [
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

const vendedoresColumns: GridColDef[] = [
  { field: "codigo", headerName: "Código", width: 100, flex: 0.8 },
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

const mockVendedores = [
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

const comisionesColumns: GridColDef[] = [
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

const mockComisiones = [
  {
    id: 1,
    codigo: "PLAN-001",
    descripcion: "Plan Estándar",
    porcentaje: "5%",
    vigente: true,
  },
  {
    id: 2,
    codigo: "PLAN-002",
    descripcion: "Plan Premium",
    porcentaje: "7%",
    vigente: true,
  },
];

const usuariosColumns: GridColDef[] = [
  { field: "usuario", headerName: "Usuario", width: 120, flex: 0.8 },
  { field: "nombre", headerName: "Nombre", width: 200, flex: 1.5 },
  { field: "nivelAcceso", headerName: "Nivel", width: 150, flex: 1 },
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

const mockUsuarios = [
  {
    id: 1,
    usuario: "admin",
    nombre: "Administrador",
    nivelAcceso: "1 - Administrador",
    activo: true,
  },
  {
    id: 2,
    usuario: "supervisor",
    nombre: "Supervisor General",
    nivelAcceso: "2 - Supervisor",
    activo: true,
  },
  {
    id: 3,
    usuario: "operador",
    nombre: "Operador Ventas",
    nivelAcceso: "3 - Operador",
    activo: true,
  },
];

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
      const fr = mockFracciones.find(
        (f) => String(f.numero) === fraccionNumero
      );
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

const mockLotes = [
  {
    id: 1,
    fraccion: "1",
    manzana: "5",
    lote: "10",
    precio: "50.000.000",
    estado: "Libre",
    ultimoPropietario: "Juan Pérez",
  },
  {
    id: 2,
    fraccion: "1",
    manzana: "5",
    lote: "11",
    precio: "55.000.000",
    estado: "Vendido",
    ultimoPropietario: "María González",
  },
  {
    id: 3,
    fraccion: "2",
    manzana: "3",
    lote: "7",
    precio: "48.000.000",
    estado: "Reservado",
    ultimoPropietario: "Carlos Rodríguez",
  },
  {
    id: 4,
    fraccion: "3",
    manzana: "A",
    lote: "1",
    precio: "45.000.000",
    estado: "Libre",
    ultimoPropietario: "Sin propietario",
  },
  {
    id: 5,
    fraccion: "10",
    manzana: "E",
    lote: "13",
    precio: "48.720.000",
    estado: "Libre",
    ultimoPropietario: "Jorge Adalberto Viedal Lopez",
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

  const handleAgregar = (tab: string) => {
    setShowForm({ ...showForm, [tab]: true });
  };

  const handleCancelar = (tab: string) => {
    setShowForm({ ...showForm, [tab]: false });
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
                <Button onClick={() => handleAgregar("fracciones")}>
                  <Plus className="mr-2 h-4 w-4" />
                  Agregar Fracción
                </Button>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={mockFracciones}
                    columns={fraccionesColumns}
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
                <Button>
                  <Save className="mr-2 h-4 w-4" />
                  Guardar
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
                <Button onClick={() => handleAgregar("lotes")}>
                  <Plus className="mr-2 h-4 w-4" />
                  Agregar Lote
                </Button>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={mockLotes}
                    columns={lotesColumns}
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
                        <Select>
                          <SelectTrigger id="fraccionLote">
                            <SelectValue placeholder="Seleccionar" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="1">Fracción 1</SelectItem>
                            <SelectItem value="2">Fracción 2</SelectItem>
                            <SelectItem value="3">Fracción 3</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="manzanaLote">Manzana N° *</Label>
                        {/* Permitir valores alfanuméricos en manzana (ej: A, E, 3B) */}
                        <Input id="manzanaLote" type="text" placeholder="1" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="loteNumero">Lote N° *</Label>
                        <Input id="loteNumero" type="number" placeholder="1" />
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
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="precioLote">Precio *</Label>
                        <Input
                          id="precioLote"
                          type="number"
                          placeholder="50000000"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="estadoLote">Estado *</Label>
                      <Select>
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
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="fondo">Fondo (m)</Label>
                        <Input
                          id="fondo"
                          type="number"
                          step="0.01"
                          placeholder="20.00"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="superficie">Superficie (m²)</Label>
                        <Input
                          id="superficie"
                          type="number"
                          disabled
                          value="200.00"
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
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ladoB">Lado B (m)</Label>
                        <Input
                          id="ladoB"
                          type="number"
                          step="0.01"
                          placeholder="20.00"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ladoX">Lado X (m)</Label>
                        <Input
                          id="ladoX"
                          type="number"
                          step="0.01"
                          placeholder="0.00"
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
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="linderoSur">Sur</Label>
                          <Input id="linderoSur" placeholder="Lote 2" />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="linderoEste">Este</Label>
                          <Input id="linderoEste" placeholder="Lote 5" />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="linderoOeste">Oeste</Label>
                          <Input
                            id="linderoOeste"
                            placeholder="Avenida Central"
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
                  <Button>
                    <Save className="mr-2 h-4 w-4" />
                    Guardar Lote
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
                <Button onClick={() => handleAgregar("clientes")}>
                  <Plus className="mr-2 h-4 w-4" />
                  Agregar Cliente
                </Button>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={mockClientes}
                    columns={clientesColumns}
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
                      <Label htmlFor="codigoCliente">Código cliente</Label>
                      <Input id="codigoCliente" placeholder="CLI-001" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="nombreCliente">Nombre *</Label>
                      <Input id="nombreCliente" placeholder="Juan" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="apellidoCliente">Apellido *</Label>
                      <Input id="apellidoCliente" placeholder="Pérez" />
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
                          <SelectItem value="py">Paraguay</SelectItem>
                          <SelectItem value="ar">Argentina</SelectItem>
                          <SelectItem value="br">Brasil</SelectItem>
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
                <Button>
                  <Save className="mr-2 h-4 w-4" />
                  Guardar Cliente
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
                <Button onClick={() => handleAgregar("vendedores")}>
                  <Plus className="mr-2 h-4 w-4" />
                  Agregar Vendedor
                </Button>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={mockVendedores}
                    columns={vendedoresColumns}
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
                    <Input id="codigoVendedor" placeholder="VEN-001" />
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
                  <Button>
                    <Save className="mr-2 h-4 w-4" />
                    Guardar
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
                <Button onClick={() => handleAgregar("comisiones")}>
                  <Plus className="mr-2 h-4 w-4" />
                  Agregar Tipo de Comisión
                </Button>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={mockComisiones}
                    columns={comisionesColumns}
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
                  <Button>
                    <Save className="mr-2 h-4 w-4" />
                    Guardar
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
                <Button onClick={() => handleAgregar("usuarios")}>
                  <Plus className="mr-2 h-4 w-4" />
                  Agregar Usuario
                </Button>
              </CardHeader>
              <CardContent>
                <div style={{ height: 500, width: "100%" }}>
                  <DataGrid
                    rows={mockUsuarios}
                    columns={usuariosColumns}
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
                  <Button>
                    <Save className="mr-2 h-4 w-4" />
                    Guardar Usuario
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
