"use client";

import { useState } from "react";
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
import { validateVentaFormat, formatCurrency } from "@/lib/utils";
import { Save, X, Check, FileText } from "lucide-react";
import { generarContratoVenta } from "@/lib/pdfGenerator";
import { mockVentaData } from "@/lib/mockData";

export function RegistroVenta() {
  const [activeTab, setActiveTab] = useState("general");
  const [aplicarDescuento, setAplicarDescuento] = useState(false);
  const [aplicarIva, setAplicarIva] = useState(true);
  const [cobrarInteres, setCobrarInteres] = useState(false);
  const [ivasSobreIntereses, setIvasSobreIntereses] = useState(false);

  const { register, watch, setValue } = useForm({
    defaultValues: {
      numeroVenta: "",
      fecha: new Date().toISOString().split("T")[0],
      precio: 0,
      descuento: 0,
      ivasCuotas: 10,
      formaPago: "Crédito",
      tipoLibreta: "Individual",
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

  const validarFormato = () => {
    const numeroVenta = watch("numeroVenta");
    if (validateVentaFormat(numeroVenta)) {
      alert("Formato válido");
    } else {
      alert("Formato inválido. Use: fracción-manzana-lote-número");
    }
  };

  const imprimirContrato = () => {
    generarContratoVenta(mockVentaData);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Registro de Venta
          </h1>
          <p className="text-muted-foreground">
            Registro unificado de operaciones comerciales
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <X className="mr-2 h-4 w-4" />
            Cancelar
          </Button>
          <Button variant="outline" size="sm" onClick={imprimirContrato}>
            <FileText className="mr-2 h-4 w-4" />
            Imprimir Contrato
          </Button>
          <Button size="sm">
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
              <CardTitle>Identificación de la Operación</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="numeroVenta">Número de venta *</Label>
                  <div className="flex gap-2">
                    <Input
                      id="numeroVenta"
                      placeholder="1-5-10-1"
                      {...register("numeroVenta")}
                    />
                    <Button variant="outline" onClick={validarFormato}>
                      <Check className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Formato: fracción-manzana-lote-número
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fecha">Fecha *</Label>
                  <Input id="fecha" type="date" {...register("fecha")} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Ubicación del Lote</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fraccion">Fracción *</Label>
                  <Select>
                    <SelectTrigger id="fraccion">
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
                  <Label htmlFor="manzana">Manzana *</Label>
                  <Input id="manzana" type="number" placeholder="0" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lote">Lote *</Label>
                  <Input id="lote" type="number" placeholder="0" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nVentas">N° ventas</Label>
                  <Input id="nVentas" type="number" value="0" disabled />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="estadoLote">Estado del lote *</Label>
                <Select>
                  <SelectTrigger id="estadoLote">
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="reserva">Reserva</SelectItem>
                    <SelectItem value="disponible">
                      Disponible para venta
                    </SelectItem>
                  </SelectContent>
                </Select>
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
                  <Select>
                    <SelectTrigger id="vendedor">
                      <SelectValue placeholder="Seleccionar vendedor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Juan Pérez</SelectItem>
                      <SelectItem value="2">María González</SelectItem>
                      <SelectItem value="3">Carlos Rodríguez</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="planComision">Plan de comisión *</Label>
                  <Select>
                    <SelectTrigger id="planComision">
                      <SelectValue placeholder="Seleccionar plan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Plan Estándar (5%)</SelectItem>
                      <SelectItem value="2">Plan Premium (7%)</SelectItem>
                      <SelectItem value="3">Plan VIP (10%)</SelectItem>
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
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="importeComision">Importe comisión</Label>
                  <Input id="importeComision" placeholder="₲ 0" disabled />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cuotasComision">Cuotas comisión</Label>
                  <Input id="cuotasComision" placeholder="1,2,3-6,10" />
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
              <CardTitle>Información Personal</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="codigoCliente">Código cliente</Label>
                  <Input id="codigoCliente" placeholder="CLI-001" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ci">C.I. Nº</Label>
                  <Input id="ci" placeholder="1.234.567" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nombre">Nombre *</Label>
                  <Input id="nombre" placeholder="Nombre" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="apellido">Apellido *</Label>
                  <Input id="apellido" placeholder="Apellido" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fechaNacimiento">Fecha de Nacimiento</Label>
                  <Input id="fechaNacimiento" type="date" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pais">País</Label>
                  <Select>
                    <SelectTrigger id="pais">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="py">Paraguay</SelectItem>
                      <SelectItem value="ar">Argentina</SelectItem>
                      <SelectItem value="br">Brasil</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="estadoCivil">Estado Civil</Label>
                  <Select>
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
                  <RadioGroup defaultValue="Masculino">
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
                  <Input id="titulo" placeholder="Ej: Ingeniero, Doctor" />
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
                  <Input id="direccionParticular" placeholder="Dirección" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="telefonoParticular">
                    Teléfono particular
                  </Label>
                  <Input id="telefonoParticular" placeholder="(021) 123-456" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="direccionLaboral">Dirección laboral</Label>
                  <Input id="direccionLaboral" placeholder="Dirección" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="telefonoLaboral">Teléfono laboral</Label>
                  <Input id="telefonoLaboral" placeholder="(021) 123-456" />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="telefonoMovil">Teléfono móvil</Label>
                <Input id="telefonoMovil" placeholder="(0981) 123-456" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notas">Notas</Label>
                <Textarea
                  id="notas"
                  placeholder="Observaciones adicionales..."
                  rows={4}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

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
  );
}
