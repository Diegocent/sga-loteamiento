"use client";

import type React from "react";

import { useState, useEffect } from "react";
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
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DataGrid,
  type GridColDef,
  type GridRowSelectionModel,
} from "@mui/x-data-grid";
import { Search, Save, Printer, FileText, Plus, Eye } from "lucide-react";
import { esGridLocale } from "@/lib/gridLocale";
import { formatCurrency } from "@/lib/utils";
import { generarEstadoCuenta, generarPlanillaCaja } from "@/lib/pdfGenerator";
import { apiService } from "@/services/api";

const cobranzasColumns: GridColDef[] = [
  { 
    field: "fecha_cobro", 
    headerName: "Fecha", 
    width: 120, 
    flex: 0.9,
    valueFormatter: (params: any) => {
      if (!params.value) return "";
      const date = new Date(params.value);
      return date.toLocaleDateString("es-PY");
    },
  },
  { field: "cliente_nombre", headerName: "Cliente", width: 200, flex: 2 },
  { field: "ubicacion", headerName: "F-M-L", width: 100, flex: 1 },
  { field: "cuota_info", headerName: "Cuota", width: 80, flex: 0.8 },
  {
    field: "total_cobrado",
    headerName: "Monto",
    width: 130,
    flex: 1,
    valueFormatter: (params: any) => formatCurrency(params.value),
  },
  { field: "cobrador_nombre", headerName: "Cobrador", width: 150, flex: 1 },
  {
    field: "actions",
    headerName: "Acciones",
    width: 100,
    flex: 0.6,
    renderCell: () => (
      <Button size="sm" variant="ghost">
        <Eye className="h-4 w-4" />
      </Button>
    ),
  },
];

const cuotasColumns: GridColDef[] = [
  {
    field: "fecha_vencimiento",
    headerName: "Vencimiento",
    width: 120,
    flex: 1,
    valueFormatter: (params: any) => {
      if (!params.value) return "";
      const date = new Date(params.value);
      return date.toLocaleDateString("es-PY");
    },
  },
  {
    field: "numero_cuota",
    headerName: "Cuota",
    width: 80,
    flex: 0.6,
  },
  {
    field: "capital",
    headerName: "Capital",
    width: 130,
    flex: 1,
    type: "number",
    valueFormatter: (params: any) => formatCurrency(params.value),
  },
  {
    field: "iva",
    headerName: "IVA",
    width: 120,
    flex: 0.8,
    type: "number",
    valueFormatter: (params: any) => formatCurrency(params.value),
  },
  {
    field: "interes",
    headerName: "Interés",
    width: 120,
    flex: 0.8,
    type: "number",
    valueFormatter: (params: any) => formatCurrency(params.value),
  },
  {
    field: "total",
    headerName: "Total",
    width: 140,
    flex: 1,
    type: "number",
    valueFormatter: (params: any) => formatCurrency(params.value),
  },
];

export function GestionCobranzas() {
  const [showForm, setShowForm] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedCuotas, setSelectedCuotas] = useState<GridRowSelectionModel>(
    []
  );
  const [totales, setTotales] = useState({
    cuotas: 0,
    capital: 0,
    iva: 0,
    interes: 0,
    total: 0,
  });

  // Estado para el concepto y datos derivados de la selección
  const [concepto, setConcepto] = useState("");
  const [cantidadCuotasSeleccionadas, setCantidadCuotasSeleccionadas] =
    useState(0);
  const [precioPorCuota, setPrecioPorCuota] = useState(0);

  const [fraccion, setFraccion] = useState("");
  const [manzana, setManzana] = useState("");
  const [lote, setLote] = useState("");
  const [clienteCargado, setClienteCargado] = useState(false);
  const [cobranzas, setCobranzas] = useState<any[]>([]);
  const [cuotas, setCuotas] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [clienteData, setClienteData] = useState<any>(null);

  // Cargar cobranzas al montar el componente
  useEffect(() => {
    const cargarCobranzas = async () => {
      try {
        setLoading(true);
        const data = await apiService.getCobranzas();
        // Mapear datos para la tabla
        const cobranzasMapeadas = await Promise.all(
          data.map(async (cob: any) => {
            // Necesitaríamos obtener datos de la cuota y venta para mostrar cliente y ubicación
            // Por ahora usamos los datos básicos
            return {
              ...cob,
              cliente_nombre: "Cargando...", // Se puede mejorar obteniendo datos de la relación
              ubicacion: "-",
              cuota_info: `Cuota ${cob.cuota_id}`,
              cobrador_nombre: "Cobrador",
            };
          })
        );
        setCobranzas(cobranzasMapeadas);
      } catch (error) {
        console.error("Error cargando cobranzas:", error);
      } finally {
        setLoading(false);
      }
    };

    if (!showForm) {
      cargarCobranzas();
    }
  }, [showForm]);

  const handleKeyDown = async (e: React.KeyboardEvent, field: string) => {
    if (e.key === "Enter") {
      if (field === "lote" && fraccion && manzana && lote) {
        try {
          setLoading(true);
          // Obtener cuotas vencidas para el lote
          const fraccionId = parseInt(fraccion);
          const manzanaNum = parseInt(manzana);
          const loteNum = parseInt(lote);
          
          const cuotasData = await apiService.getCuotasVencidas(
            fraccionId,
            manzanaNum,
            loteNum
          );
          
          setCuotas(cuotasData);
          setClienteCargado(true);
        } catch (error) {
          console.error("Error cargando cuotas:", error);
          alert("Error al cargar las cuotas. Verifique los datos ingresados.");
        } finally {
          setLoading(false);
        }
      }
    }
  };

  useEffect(() => {
    const cuotasSeleccionadas = cuotas.filter((cuota) =>
      selectedCuotas.includes(cuota.id)
    );
    const nuevosTotales = cuotasSeleccionadas.reduce(
      (acc, cuota) => ({
        cuotas: acc.cuotas + 1,
        capital: acc.capital + cuota.capital,
        iva: acc.iva + cuota.iva,
        interes: acc.interes + cuota.interes,
        total: acc.total + cuota.total,
      }),
      { cuotas: 0, capital: 0, iva: 0, interes: 0, total: 0 }
    );
    setTotales(nuevosTotales);
    // Actualizar cantidad y precio por cuota
    setCantidadCuotasSeleccionadas(nuevosTotales.cuotas);
    setPrecioPorCuota(
      nuevosTotales.cuotas ? nuevosTotales.total / nuevosTotales.cuotas : 0
    );

    // Construir el concepto concatenado para todas las cuotas seleccionadas
    const monthNames = [
      "enero",
      "febrero",
      "marzo",
      "abril",
      "mayo",
      "junio",
      "julio",
      "agosto",
      "septiembre",
      "octubre",
      "noviembre",
      "diciembre",
    ];

    const conceptoParts = cuotasSeleccionadas.map((c) => {
      // c.fecha_vencimiento viene como ISO string
      let monthName = "";
      if (c.fecha_vencimiento) {
        const date = new Date(c.fecha_vencimiento);
        const monthIndex = date.getMonth();
        const raw = monthNames[monthIndex] || "";
        monthName = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : "";
      }

      return `nro ${c.numero_cuota} - mes ${monthName}`;
    });

    // Prefijo único al inicio y luego la lista de cuotas seleccionadas
    setConcepto(
      conceptoParts.length > 0
        ? `Pago de cuota/s: ${conceptoParts.join("; ")}`
        : ""
    );
  }, [selectedCuotas]);

  const imprimirFactura = () => {
    // Los datos para el PDF se pueden obtener de las cuotas seleccionadas
    generarPlanillaCaja({
      numeroPlanilla: 1,
      fecha: new Date().toISOString(),
      cobranzas: cuotas.filter((c) => selectedCuotas.includes(c.id)),
    });
  };

  const imprimirEstadoCuenta = () => {
    // Los datos para el PDF se pueden obtener del cliente
    generarEstadoCuenta({
      cliente: clienteData,
      cuotas: cuotas.filter((c) => selectedCuotas.includes(c.id)),
    });
  };

  const cargarCuotasSeleccionadas = () => {
    console.log("[v0] Cargando cuotas seleccionadas:", selectedCuotas);
    setDialogOpen(false);
    // Los datos ya están cargados en el estado
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Gestión de Cobranzas
          </h1>
          <p className="text-muted-foreground">
            Registro y consulta de pagos de cuotas
          </p>
        </div>
        {!showForm && (
          <Button onClick={() => setShowForm(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Generar Nuevo Cobro
          </Button>
        )}
      </div>

      {!showForm ? (
        <Card>
          <CardHeader>
            <CardTitle>Lista de Cobranzas</CardTitle>
          </CardHeader>
          <CardContent>
            <div style={{ height: 500, width: "100%" }}>
              <DataGrid
                rows={cobranzas}
                columns={cobranzasColumns}
                pageSizeOptions={[10, 25, 50]}
                disableRowSelectionOnClick
                localeText={esGridLocale}
                loading={loading}
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Identificación Rápida</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-2">
                  <Label htmlFor="fraccion">Fracción</Label>
                  <Select value={fraccion} onValueChange={setFraccion}>
                    <SelectTrigger id="fraccion">
                      <SelectValue placeholder="Sel." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1</SelectItem>
                      <SelectItem value="2">2</SelectItem>
                      <SelectItem value="3">3</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="manzana">Manzana</Label>
                  <Input
                    id="manzana"
                    type="number"
                    placeholder="0"
                    value={manzana}
                    onChange={(e) => setManzana(e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, "manzana")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lote">Lote</Label>
                  <Input
                    id="lote"
                    type="number"
                    placeholder="0"
                    value={lote}
                    onChange={(e) => setLote(e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, "lote")}
                  />
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                Presione Enter dos veces en el campo Lote para cargar los datos
              </p>
            </CardContent>
          </Card>

          {clienteCargado && (
            <>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Datos del Pago</CardTitle>
                  <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline">
                        <Search className="mr-2 h-4 w-4" />
                        Consulta de Vencimientos
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-4xl">
                      <DialogHeader>
                        <DialogTitle>Cuotas a Cobrar</DialogTitle>
                        <DialogDescription>
                          Seleccione las cuotas que desea cobrar. Los totales se
                          calcularán automáticamente.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Cliente</Label>
                            <Input disabled value="Juan Pérez" />
                          </div>
                          <div className="space-y-2">
                            <Label>Venta N°</Label>
                            <Input disabled value="1-5-10-1" />
                          </div>
                        </div>

                        <div style={{ height: 400, width: "100%" }}>
                          <DataGrid
                            rows={cuotas}
                            columns={cuotasColumns}
                            checkboxSelection
                            disableRowSelectionOnClick
                            pageSizeOptions={[5, 10, 25]}
                            onRowSelectionModelChange={(newSelection) => {
                              setSelectedCuotas(newSelection);
                            }}
                            rowSelectionModel={selectedCuotas}
                            localeText={esGridLocale}
                            loading={loading}
                            getRowId={(row) => row.id}
                          />
                        </div>

                        <Card>
                          <CardHeader>
                            <CardTitle>Totales</CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <div className="flex justify-between">
                              <span>Cuotas seleccionadas:</span>
                              <span className="font-bold">
                                {totales.cuotas}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Capital:</span>
                              <span className="font-bold">
                                {formatCurrency(totales.capital)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>IVA:</span>
                              <span className="font-bold">
                                {formatCurrency(totales.iva)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Intereses:</span>
                              <span className="font-bold">
                                {formatCurrency(totales.interes)}
                              </span>
                            </div>
                            <Separator />
                            <div className="flex justify-between text-lg">
                              <span className="font-bold">TOTAL:</span>
                              <span className="font-bold text-primary">
                                {formatCurrency(totales.total)}
                              </span>
                            </div>
                          </CardContent>
                        </Card>

                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            onClick={() => setDialogOpen(false)}
                          >
                            Cancelar
                          </Button>
                          <Button onClick={cargarCuotasSeleccionadas}>
                            Cargar Selección
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="cliente">Cliente</Label>
                    <Input id="cliente" disabled value="Juan Pérez" />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="fechaPago">Fecha de pago</Label>
                      <Input
                        id="fechaPago"
                        type="date"
                        defaultValue={new Date().toISOString().split("T")[0]}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cobrador">Cobrador</Label>
                      <Select>
                        <SelectTrigger id="cobrador">
                          <SelectValue placeholder="Seleccionar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">Cobrador 1</SelectItem>
                          <SelectItem value="2">Cobrador 2</SelectItem>
                          <SelectItem value="oficina">Oficina</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="concepto">Concepto</Label>
                    <Input
                      id="concepto"
                      value={concepto}
                      onChange={(e) => setConcepto(e.target.value)}
                      placeholder="Pago de cuota"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4 mt-2">
                    <div className="space-y-2">
                      <Label htmlFor="cantidadCuotas">
                        Cantidad de cuotas a pagar
                      </Label>
                      <Input
                        id="cantidadCuotas"
                        value={String(cantidadCuotasSeleccionadas)}
                        readOnly
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="precioPorCuota">
                        Precio por cuota (promedio)
                      </Label>
                      <Input
                        id="precioPorCuota"
                        value={
                          precioPorCuota
                            ? String(precioPorCuota.toFixed(2))
                            : "0"
                        }
                        readOnly
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Desglose de Importes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="importeCuota">Importe cuota</Label>
                      <Input
                        id="importeCuota"
                        type="number"
                        value={totales.capital}
                        readOnly
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="iva">IVA</Label>
                      <Input
                        id="iva"
                        type="number"
                        value={totales.iva}
                        readOnly
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="interes">Interés</Label>
                      <Input
                        id="interes"
                        type="number"
                        value={totales.interes}
                        readOnly
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="otros">Otros</Label>
                      <Input id="otros" type="number" placeholder="0" />
                    </div>
                  </div>

                  <Separator />

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="descuentoCapital">
                        Descuento capital
                      </Label>
                      <Input
                        id="descuentoCapital"
                        type="number"
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="descuentoIntereses">
                        Descuento intereses
                      </Label>
                      <Input
                        id="descuentoIntereses"
                        type="number"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="font-medium">Subtotal:</span>
                      <span className="font-bold">
                        {formatCurrency(totales.total)}
                      </span>
                    </div>
                    <div className="flex justify-between text-lg">
                      <span className="font-medium">Total a cobrar:</span>
                      <span className="font-bold text-primary">
                        {formatCurrency(totales.total)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Nuevo saldo:</span>
                      <span className="font-bold">
                        {formatCurrency(50850000 - totales.total)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1 bg-transparent"
                  onClick={() => setShowForm(false)}
                >
                  Cancelar
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 bg-transparent"
                  onClick={imprimirFactura}
                >
                  <Printer className="mr-2 h-4 w-4" />
                  Imprimir Factura
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 bg-transparent"
                  onClick={imprimirEstadoCuenta}
                >
                  <FileText className="mr-2 h-4 w-4" />
                  Estado de Cuenta
                </Button>
                <Button className="flex-1">
                  <Save className="mr-2 h-4 w-4" />
                  Guardar
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
