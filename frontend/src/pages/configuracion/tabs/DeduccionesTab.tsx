"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

interface DeduccionesTabProps {
  config: {
    resolucion_deduccion: string;
    porcentaje_deduccion: number;
    fecha_resolucion_deduccion: string;
    fecha_vigencia_deduccion: string;
    vigente_deduccion: boolean;
  };
  onConfigChange: (updates: Partial<DeduccionesTabProps["config"]>) => void;
}

export function DeduccionesTab({ config, onConfigChange }: DeduccionesTabProps) {
  return (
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
              onChange={(e) => onConfigChange({ resolucion_deduccion: e.target.value })}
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
                onConfigChange({ porcentaje_deduccion: parseFloat(e.target.value) || 0 })
              }
              placeholder="0"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="fechaResolucionDeduccion">Fecha de Resolución</Label>
            <Input
              id="fechaResolucionDeduccion"
              type="date"
              value={config.fecha_resolucion_deduccion}
              onChange={(e) => onConfigChange({ fecha_resolucion_deduccion: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fechaVigenciaDeduccion">Fecha de Vigencia</Label>
            <Input
              id="fechaVigenciaDeduccion"
              type="date"
              value={config.fecha_vigencia_deduccion}
              onChange={(e) => onConfigChange({ fecha_vigencia_deduccion: e.target.value })}
            />
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="vigenteDeduccion"
            checked={config.vigente_deduccion}
            onCheckedChange={(checked) =>
              onConfigChange({ vigente_deduccion: checked === true })
            }
          />
          <Label htmlFor="vigenteDeduccion" className="cursor-pointer">
            Deducciones vigentes
          </Label>
        </div>
      </CardContent>
    </Card>
  );
}

