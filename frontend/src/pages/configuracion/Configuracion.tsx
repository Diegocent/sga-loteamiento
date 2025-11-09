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
import { Save, Database } from "lucide-react";
import { apiService } from "@/services/api";

export function Configuracion() {
  const [countries, setCountries] = useState<any[]>([]);
  const [newCountry, setNewCountry] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const resp = await apiService.getPaises();
        if (!mounted) return;
        // resp may be an array or wrapped
        const list = (resp && (resp.data || resp)) || [];
        setCountries(list as any[]);
      } catch (err: any) {
        setError(String(err));
      } finally {
        setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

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

      <Card>
        <CardHeader>
          <CardTitle>Configuración de Deducciones</CardTitle>
          <CardDescription>Parámetros de deducciones legales</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="resolucionDeduccion">Resolución N°</Label>
              <Input id="resolucionDeduccion" placeholder="RES-2024-001" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="porcentajeDeduccion">Porcentaje</Label>
              <Input id="porcentajeDeduccion" type="number" placeholder="10" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fechaResolucionDed">Fecha Resolución</Label>
              <Input id="fechaResolucionDed" type="date" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fechaVigenciaDed">Fecha de inicio</Label>
              <Input id="fechaVigenciaDed" type="date" />
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox id="vigenteDeduccion" defaultChecked />
            <Label htmlFor="vigenteDeduccion">Vigente</Label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Configuración de IVA</CardTitle>
          <CardDescription>Tasas de IVA aplicables</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="ivaCuotas">% IVA cuotas</Label>
              <Select defaultValue="10">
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
              <Select defaultValue="10">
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
            <Input id="aplicarDesde" type="date" />
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox id="mantenerConfigAntigua" />
            <Label htmlFor="mantenerConfigAntigua">
              Mantener configuración para ventas antiguas
            </Label>
          </div>
        </CardContent>
      </Card>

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
              <Input id="facturaActual" placeholder="001-001-0000001" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="proximoNumero">Próximo número</Label>
              <Input id="proximoNumero" disabled value="001-001-0000002" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="formatoNumeracion">Formato</Label>
            <Input
              id="formatoNumeracion"
              placeholder="001-001-0000000"
              defaultValue="001-001-0000000"
            />
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox id="reiniciarAnual" />
            <Label htmlFor="reiniciarAnual">Reiniciar al cambiar año</Label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Configuración de Backup</CardTitle>
          <CardDescription>Respaldo automático de datos</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Backup automático</Label>
            <RadioGroup defaultValue="diario">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="diario" id="diario" />
                <Label htmlFor="diario">Diario</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="semanal" id="semanal" />
                <Label htmlFor="semanal">Semanal</Label>
              </div>
            </RadioGroup>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="horaBackup">Hora backup</Label>
              <Input id="horaBackup" type="time" defaultValue="02:00" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ubicacionBackup">Ubicación</Label>
              <div className="flex gap-2">
                <Input id="ubicacionBackup" placeholder="C:\Backups" />
                <Button variant="outline" size="sm">
                  Examinar
                </Button>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox id="comprimir" defaultChecked />
            <Label htmlFor="comprimir">Comprimir (ZIP)</Label>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ultimoBackup">Último backup</Label>
            <Input id="ultimoBackup" disabled value="31/10/2024 02:00:00" />
          </div>

          <Button variant="outline" className="w-full bg-transparent">
            <Database className="mr-2 h-4 w-4" />
            Ejecutar Backup Ahora
          </Button>
        </CardContent>
      </Card>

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
        <Button variant="outline">Cancelar</Button>
        <Button>
          <Save className="mr-2 h-4 w-4" />
          Guardar Configuración
        </Button>
      </div>
    </div>
  );
}
