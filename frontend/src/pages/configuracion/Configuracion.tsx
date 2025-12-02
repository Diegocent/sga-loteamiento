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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Save, Database, FileText, Shield, Users } from "lucide-react";
import { apiService } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function Configuracion() {
  const { user } = useAuthStore();
  const isAdmin = user?.nivelAcceso === 1;

  const [countries, setCountries] = useState<any[]>([]);
  const [newCountry, setNewCountry] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("deducciones");

  // Estado de configuración
  const [config, setConfig] = useState({
    // Deducciones
    resolucion_deduccion: "",
    porcentaje_deduccion: 0,
    fecha_resolucion_deduccion: "",
    fecha_vigencia_deduccion: "",
    vigente_deduccion: true,

    // IVA e Intereses
    iva_cuotas: 10,
    iva_intereses: 10,
    aplicar_desde: "",
    mantener_config_antigua: false,

    // Numeradores
    numero_factura_actual: "001-001-0000001",
    formato_numeracion: "001-001-0000000",
    reiniciar_anual: false,
    proximo_numero: "001-001-0000002",

    // Backup
    backup_automatico: "diario",
    hora_backup: "02:00",
    ubicacion_backup: "",
    comprimir_backup: true,
    ultimo_backup: "",

    // Permisos
    permisos_pantallas: {} as Record<string, number[]>,

    // Contratos
    plantilla_contrato: "",
    imagenes_contrato: {} as Record<string, string>,
  });

  // Pantallas disponibles para permisos
  const pantallas = [
    { id: "dashboard", nombre: "Dashboard" },
    { id: "ventas", nombre: "Gestión Comercial" },
    { id: "cobranzas", nombre: "Tesorería" },
    { id: "cierre-caja", nombre: "Cierre de Caja" },
    { id: "catalogos", nombre: "Catálogos" },
    { id: "reportes", nombre: "Reportes" },
    { id: "configuracion", nombre: "Configuración" },
  ];

  const nivelesAcceso = [
    { id: 1, nombre: "Administrador" },
    { id: 2, nombre: "Supervisor" },
    { id: 3, nombre: "Operador" },
    { id: 4, nombre: "Consulta" },
  ];

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [configResp, paisesResp] = await Promise.all([
        apiService.getConfiguracionSistema(),
        apiService.getPaises(),
      ]);

      const configData = (configResp as any)?.data || configResp || {};
      setConfig((prev) => ({
        ...prev,
        ...configData,
        permisos_pantallas: configData.permisos_pantallas || {},
        imagenes_contrato: configData.imagenes_contrato || {},
      }));

      const list = (paisesResp && ((paisesResp as any).data || paisesResp)) || [];
      setCountries(list as any[]);
    } catch (err: any) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function saveConfig() {
    if (!isAdmin) {
      alert("Solo los administradores pueden guardar la configuración");
      return;
    }

    setSaving(true);
    try {
      await apiService.updateConfiguracionSistema(config);
      alert("Configuración guardada correctamente");
    } catch (err: any) {
      alert(`Error al guardar: ${err.message || "Error desconocido"}`);
    } finally {
      setSaving(false);
    }
  }

  async function ejecutarBackup() {
    if (!isAdmin) {
      alert("Solo los administradores pueden ejecutar backups");
      return;
    }

    setSaving(true);
    try {
      const resp = await apiService.ejecutarBackup();
      alert("Backup ejecutado correctamente");
      await loadData(); // Recargar para actualizar último backup
    } catch (err: any) {
      alert(`Error al ejecutar backup: ${err.message || "Error desconocido"}`);
    } finally {
      setSaving(false);
    }
  }

  async function addCountry() {
    const val = newCountry.trim();
    if (!val) return;
    if (countries.find((c) => c.nombre === val)) return;
    try {
      setLoading(true);
      const created = await apiService.createPais({ nombre: val });
      const item = (created && (created.data || created)) || created;
      setCountries((s) => [item, ...s]);
      setNewCountry("");
    } catch (err: any) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function removeCountry(idx: number) {
    const c = countries[idx];
    if (!c) return;
    try {
      setLoading(true);
      await apiService.deletePais(c.id);
      setCountries((s) => s.filter((x) => x.id !== c.id));
    } catch (err: any) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  function togglePermiso(pantallaId: string, nivelId: number) {
    if (!isAdmin) return;

    setConfig((prev) => {
      const permisos = { ...prev.permisos_pantallas };
      const pantallaPermisos = permisos[pantallaId] || [];
      const index = pantallaPermisos.indexOf(nivelId);

      if (index >= 0) {
        pantallaPermisos.splice(index, 1);
      } else {
        pantallaPermisos.push(nivelId);
      }

      permisos[pantallaId] = pantallaPermisos;
      return { ...prev, permisos_pantallas: permisos };
    });
  }

  function tienePermiso(pantallaId: string, nivelId: number): boolean {
    const permisos = config.permisos_pantallas[pantallaId] || [];
    return permisos.includes(nivelId);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Configuración del Sistema
        </h1>
        <p className="text-muted-foreground">
          Parámetros generales y configuración del sistema
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="deducciones">Deducciones</TabsTrigger>
          <TabsTrigger value="iva">IVA e Intereses</TabsTrigger>
          <TabsTrigger value="numeradores">Numeradores</TabsTrigger>
          <TabsTrigger value="backup">Backup</TabsTrigger>
          <TabsTrigger value="permisos" disabled={!isAdmin}>
            Permisos
          </TabsTrigger>
          <TabsTrigger value="contratos">Contratos</TabsTrigger>
        </TabsList>

        {/* Deducciones */}
        <TabsContent value="deducciones">
          <Card>
            <CardHeader>
              <CardTitle>Configuración de Deducciones</CardTitle>
              <CardDescription>Parámetros de deducciones legales</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="resolucionDeduccion">Resolución N°</Label>
                  <Input
                    id="resolucionDeduccion"
                    value={config.resolucion_deduccion}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        resolucion_deduccion: e.target.value,
                      }))
                    }
                    placeholder="RES-2024-001"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="porcentajeDeduccion">Porcentaje</Label>
                  <Input
                    id="porcentajeDeduccion"
                    type="number"
                    value={config.porcentaje_deduccion}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        porcentaje_deduccion: parseFloat(e.target.value) || 0,
                      }))
                    }
                    placeholder="10"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fechaResolucionDed">Fecha Resolución</Label>
                  <Input
                    id="fechaResolucionDed"
                    type="date"
                    value={config.fecha_resolucion_deduccion}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        fecha_resolucion_deduccion: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fechaVigenciaDed">Fecha de inicio</Label>
                  <Input
                    id="fechaVigenciaDed"
                    type="date"
                    value={config.fecha_vigencia_deduccion}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        fecha_vigencia_deduccion: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="vigenteDeduccion"
                  checked={config.vigente_deduccion}
                  onCheckedChange={(checked) =>
                    setConfig((prev) => ({
                      ...prev,
                      vigente_deduccion: checked === true,
                    }))
                  }
                />
                <Label htmlFor="vigenteDeduccion">Vigente</Label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* IVA e Intereses */}
        <TabsContent value="iva">
          <Card>
            <CardHeader>
              <CardTitle>Configuración de IVA e Intereses</CardTitle>
              <CardDescription>Tasas de IVA e intereses aplicables</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="ivaCuotas">% IVA cuotas</Label>
                  <Select
                    value={String(config.iva_cuotas)}
                    onValueChange={(val) =>
                      setConfig((prev) => ({
                        ...prev,
                        iva_cuotas: parseInt(val),
                      }))
                    }
                  >
                    <SelectTrigger id="ivaCuotas">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5%</SelectItem>
                      <SelectItem value="10">10%</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ivaIntereses">% IVA intereses</Label>
                  <Select
                    value={String(config.iva_intereses)}
                    onValueChange={(val) =>
                      setConfig((prev) => ({
                        ...prev,
                        iva_intereses: parseInt(val),
                      }))
                    }
                  >
                    <SelectTrigger id="ivaIntereses">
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
                <Label htmlFor="aplicarDesde">Aplicar desde</Label>
                <Input
                  id="aplicarDesde"
                  type="date"
                  value={config.aplicar_desde}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      aplicar_desde: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="mantenerConfigAntigua"
                  checked={config.mantener_config_antigua}
                  onCheckedChange={(checked) =>
                    setConfig((prev) => ({
                      ...prev,
                      mantener_config_antigua: checked === true,
                    }))
                  }
                />
                <Label htmlFor="mantenerConfigAntigua">
                  Mantener configuración para ventas antiguas
                </Label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Numeradores */}
        <TabsContent value="numeradores">
          <Card>
            <CardHeader>
              <CardTitle>Control de Numeradores</CardTitle>
              <CardDescription>
                Configuración de numeración de documentos
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="facturaActual">N° Factura actual</Label>
                  <Input
                    id="facturaActual"
                    value={config.numero_factura_actual}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        numero_factura_actual: e.target.value,
                      }))
                    }
                    placeholder="001-001-0000001"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="proximoNumero">Próximo número</Label>
                  <Input
                    id="proximoNumero"
                    disabled
                    value={config.proximo_numero}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="formatoNumeracion">Formato</Label>
                <Input
                  id="formatoNumeracion"
                  value={config.formato_numeracion}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      formato_numeracion: e.target.value,
                    }))
                  }
                  placeholder="001-001-0000000"
                />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="reiniciarAnual"
                  checked={config.reiniciar_anual}
                  onCheckedChange={(checked) =>
                    setConfig((prev) => ({
                      ...prev,
                      reiniciar_anual: checked === true,
                    }))
                  }
                />
                <Label htmlFor="reiniciarAnual">Reiniciar al cambiar año</Label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Backup */}
        <TabsContent value="backup">
          <Card>
            <CardHeader>
              <CardTitle>Configuración de Backup</CardTitle>
              <CardDescription>Respaldo automático de datos</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Backup automático</Label>
                <RadioGroup
                  value={config.backup_automatico}
                  onValueChange={(val) =>
                    setConfig((prev) => ({
                      ...prev,
                      backup_automatico: val,
                    }))
                  }
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="diario" id="diario" />
                    <Label htmlFor="diario">Diario</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="semanal" id="semanal" />
                    <Label htmlFor="semanal">Semanal</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="desactivado" id="desactivado" />
                    <Label htmlFor="desactivado">Desactivado</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="horaBackup">Hora backup</Label>
                  <Input
                    id="horaBackup"
                    type="time"
                    value={config.hora_backup}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        hora_backup: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ubicacionBackup">Ubicación</Label>
                  <div className="flex gap-2">
                    <Input
                      id="ubicacionBackup"
                      value={config.ubicacion_backup}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          ubicacion_backup: e.target.value,
                        }))
                      }
                      placeholder="C:\Backups"
                    />
                    <Button variant="outline" size="sm">
                      Examinar
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="comprimir"
                  checked={config.comprimir_backup}
                  onCheckedChange={(checked) =>
                    setConfig((prev) => ({
                      ...prev,
                      comprimir_backup: checked === true,
                    }))
                  }
                />
                <Label htmlFor="comprimir">Comprimir (ZIP)</Label>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ultimoBackup">Último backup</Label>
                <Input
                  id="ultimoBackup"
                  disabled
                  value={
                    config.ultimo_backup
                      ? new Date(config.ultimo_backup).toLocaleString("es-PY")
                      : "Nunca"
                  }
                />
              </div>

              <Button
                variant="outline"
                className="w-full"
                onClick={ejecutarBackup}
                disabled={!isAdmin || saving}
              >
                <Database className="mr-2 h-4 w-4" />
                Ejecutar Backup Ahora
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Permisos */}
        <TabsContent value="permisos">
          <Card>
            <CardHeader>
              <CardTitle>
                <Shield className="mr-2 inline h-5 w-5" />
                Permisos por Pantalla
              </CardTitle>
              <CardDescription>
                Configure qué niveles de acceso pueden ver cada pantalla
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pantalla</TableHead>
                    {nivelesAcceso.map((nivel) => (
                      <TableHead key={nivel.id} className="text-center">
                        {nivel.nombre}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pantallas.map((pantalla) => (
                    <TableRow key={pantalla.id}>
                      <TableCell className="font-medium">
                        {pantalla.nombre}
                      </TableCell>
                      {nivelesAcceso.map((nivel) => (
                        <TableCell key={nivel.id} className="text-center">
                          <Checkbox
                            checked={tienePermiso(pantalla.id, nivel.id)}
                            onCheckedChange={() =>
                              togglePermiso(pantalla.id, nivel.id)
                            }
                            disabled={!isAdmin}
                          />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Contratos */}
        <TabsContent value="contratos">
          <Card>
            <CardHeader>
              <CardTitle>
                <FileText className="mr-2 inline h-5 w-5" />
                Personalización de Contratos
              </CardTitle>
              <CardDescription>
                Personalice las plantillas de contratos con valores dinámicos
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="plantillaContrato">Plantilla de Contrato</Label>
                <Textarea
                  id="plantillaContrato"
                  value={config.plantilla_contrato}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      plantilla_contrato: e.target.value,
                    }))
                  }
                  placeholder="Ejemplo: El/La {cliente_nombre} {cliente_apellido} con CI {cliente_ci}..."
                  rows={10}
                />
                <p className="text-sm text-muted-foreground">
                  Variables disponibles: {"{cliente_nombre}"}, {"{cliente_apellido}"}, {"{cliente_ci}"}, {"{cliente_sexo}"}, {"{lote_numero}"}, {"{manzana_numero}"}, {"{fraccion_nombre}"}, {"{precio}"}, {"{fecha_venta}"}
                </p>
              </div>

              <div className="space-y-2">
                <Label>Imágenes para Contratos</Label>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="imagenLogo">Logo (Base64)</Label>
                    <Textarea
                      id="imagenLogo"
                      value={config.imagenes_contrato.logo || ""}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          imagenes_contrato: {
                            ...prev.imagenes_contrato,
                            logo: e.target.value,
                          },
                        }))
                      }
                      placeholder="data:image/png;base64,..."
                      rows={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="imagenFirma">Firma (Base64)</Label>
                    <Textarea
                      id="imagenFirma"
                      value={config.imagenes_contrato.firma || ""}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          imagenes_contrato: {
                            ...prev.imagenes_contrato,
                            firma: e.target.value,
                          },
                        }))
                      }
                      placeholder="data:image/png;base64,..."
                      rows={3}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Países */}
      <Card>
        <CardHeader>
          <CardTitle>Configuración de Países</CardTitle>
          <CardDescription>
            Agregar / eliminar países usados por el sistema
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="nuevoPais">Agregar país</Label>
              <div className="flex gap-2">
                <Input
                  id="nuevoPais"
                  value={newCountry}
                  onChange={(e) =>
                    setNewCountry((e.target as HTMLInputElement).value)
                  }
                  placeholder="Nombre del país"
                />
                <Button onClick={addCountry}>Agregar</Button>
              </div>
            </div>
            <div />
          </div>

          <div>
            <Label>Países configurados</Label>
            <div className="mt-2 space-y-2">
              {loading && (
                <div className="text-sm text-muted-foreground">Cargando...</div>
              )}
              {!loading && countries.length === 0 && (
                <div className="text-sm text-muted-foreground">
                  No hay países configurados
                </div>
              )}
              {countries.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between bg-slate-50 p-2 rounded"
                >
                  <div>{c.nombre}</div>
                  <div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeCountry(countries.indexOf(c))}
                    >
                      Eliminar
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => loadData()}>
          Cancelar
        </Button>
        <Button onClick={saveConfig} disabled={!isAdmin || saving}>
          <Save className="mr-2 h-4 w-4" />
          Guardar Configuración
        </Button>
      </div>
    </div>
  );
}
