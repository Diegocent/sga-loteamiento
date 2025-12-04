"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

interface IVAInteresesTabProps {
  config: {
    iva_cuotas: number;
    iva_intereses: number;
    aplicar_desde: string;
    mantener_config_antigua: boolean;
  };
  onConfigChange: (updates: Partial<IVAInteresesTabProps["config"]>) => void;
}

export function IVAInteresesTab({ config, onConfigChange }: IVAInteresesTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Configuración de IVA e Intereses</CardTitle>
        <CardDescription>Parámetros de IVA y cálculo de intereses</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="ivaCuotas">IVA sobre Cuotas (%)</Label>
            <Input
              id="ivaCuotas"
              type="number"
              value={config.iva_cuotas}
              onChange={(e) => onConfigChange({ iva_cuotas: parseInt(e.target.value) || 0 })}
              placeholder="10"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ivaIntereses">IVA sobre Intereses (%)</Label>
            <Input
              id="ivaIntereses"
              type="number"
              value={config.iva_intereses}
              onChange={(e) => onConfigChange({ iva_intereses: parseInt(e.target.value) || 0 })}
              placeholder="10"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="aplicarDesde">Aplicar desde</Label>
          <Input
            id="aplicarDesde"
            type="date"
            value={config.aplicar_desde}
            onChange={(e) => onConfigChange({ aplicar_desde: e.target.value })}
          />
        </div>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="mantenerConfigAntigua"
            checked={config.mantener_config_antigua}
            onCheckedChange={(checked) =>
              onConfigChange({ mantener_config_antigua: checked === true })
            }
          />
          <Label htmlFor="mantenerConfigAntigua" className="cursor-pointer">
            Mantener configuración antigua
          </Label>
        </div>
      </CardContent>
    </Card>
  );
}

