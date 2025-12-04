"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

interface NumeradoresTabProps {
  config: {
    numero_factura_actual: string;
    formato_numeracion: string;
    reiniciar_anual: boolean;
    proximo_numero: string;
  };
  onConfigChange: (updates: Partial<NumeradoresTabProps["config"]>) => void;
}

export function NumeradoresTab({ config, onConfigChange }: NumeradoresTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Configuración de Numeradores</CardTitle>
        <CardDescription>Gestión de numeración de facturas</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="numeroFacturaActual">Número de Factura Actual</Label>
            <Input
              id="numeroFacturaActual"
              value={config.numero_factura_actual}
              onChange={(e) => onConfigChange({ numero_factura_actual: e.target.value })}
              placeholder="001-001-0000001"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="formatoNumeracion">Formato de Numeración</Label>
            <Input
              id="formatoNumeracion"
              value={config.formato_numeracion}
              onChange={(e) => onConfigChange({ formato_numeracion: e.target.value })}
              placeholder="001-001-0000000"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="proximoNumero">Próximo Número</Label>
          <Input
            id="proximoNumero"
            value={config.proximo_numero}
            onChange={(e) => onConfigChange({ proximo_numero: e.target.value })}
            placeholder="001-001-0000002"
            readOnly
          />
        </div>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="reiniciarAnual"
            checked={config.reiniciar_anual}
            onCheckedChange={(checked) => onConfigChange({ reiniciar_anual: checked === true })}
          />
          <Label htmlFor="reiniciarAnual" className="cursor-pointer">
            Reiniciar numeración anualmente
          </Label>
        </div>
      </CardContent>
    </Card>
  );
}

