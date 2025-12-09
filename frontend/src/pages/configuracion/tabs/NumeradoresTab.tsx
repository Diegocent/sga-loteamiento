"use client";

import { useEffect } from "react";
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
    numero_contrato_actual: string;
    formato_numeracion_contrato: string;
    reiniciar_anual_contrato: boolean;
    proximo_numero_contrato: string;
  };
  onConfigChange: (updates: Partial<NumeradoresTabProps["config"]>) => void;
}

// Función para calcular el próximo número de factura
function calcularProximoNumeroFactura(numeroActual: string): string {
  if (!numeroActual) return "";
  const partes = numeroActual.split('-');
  if (partes.length >= 3) {
    try {
      const numeroSecuencial = parseInt(partes[partes.length - 1]);
      if (!isNaN(numeroSecuencial)) {
        const nuevoNumero = numeroSecuencial + 1;
        partes[partes.length - 1] = String(nuevoNumero).padStart(7, '0');
        return partes.join('-');
      }
    } catch (e) {
      // Si falla, retornar el número actual
    }
  }
  return numeroActual;
}

// Función para calcular el próximo número de contrato
function calcularProximoNumeroContrato(numeroActual: string): string {
  if (!numeroActual) return "";
  try {
    const numeroSecuencial = parseInt(numeroActual);
    if (!isNaN(numeroSecuencial)) {
      const nuevoNumero = numeroSecuencial + 1;
      return String(nuevoNumero).padStart(numeroActual.length, '0');
    }
  } catch (e) {
    // Si falla, retornar el número actual
  }
  return numeroActual;
}

export function NumeradoresTab({ config, onConfigChange }: NumeradoresTabProps) {
  // Calcular próximo número automáticamente cuando cambia el número actual
  useEffect(() => {
    if (config.numero_factura_actual) {
      const proximo = calcularProximoNumeroFactura(config.numero_factura_actual);
      if (proximo !== config.proximo_numero) {
        onConfigChange({ proximo_numero: proximo });
      }
    }
  }, [config.numero_factura_actual]);

  useEffect(() => {
    if (config.numero_contrato_actual) {
      const proximo = calcularProximoNumeroContrato(config.numero_contrato_actual);
      if (proximo !== config.proximo_numero_contrato) {
        onConfigChange({ proximo_numero_contrato: proximo });
      }
    }
  }, [config.numero_contrato_actual]);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Configuración de Numeradores</CardTitle>
        <CardDescription>Gestión de numeración de facturas</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Sección de Facturas */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Numeración de Facturas</h3>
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
            <Label htmlFor="proximoNumero">Próximo Número de Factura</Label>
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
              Reiniciar numeración de facturas anualmente
            </Label>
          </div>
        </div>

        {/* Separador */}
        <div className="border-t" />

        {/* Sección de Contratos */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Numeración de Contratos</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="numeroContratoActual">Número de Contrato Actual</Label>
              <Input
                id="numeroContratoActual"
                value={config.numero_contrato_actual}
                onChange={(e) => onConfigChange({ numero_contrato_actual: e.target.value })}
                placeholder="0000001"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="formatoNumeracionContrato">Formato de Numeración</Label>
              <Input
                id="formatoNumeracionContrato"
                value={config.formato_numeracion_contrato}
                onChange={(e) => onConfigChange({ formato_numeracion_contrato: e.target.value })}
                placeholder="0000000"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="proximoNumeroContrato">Próximo Número de Contrato</Label>
            <Input
              id="proximoNumeroContrato"
              value={config.proximo_numero_contrato}
              onChange={(e) => onConfigChange({ proximo_numero_contrato: e.target.value })}
              placeholder="0000002"
              readOnly
            />
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="reiniciarAnualContrato"
              checked={config.reiniciar_anual_contrato}
              onCheckedChange={(checked) => onConfigChange({ reiniciar_anual_contrato: checked === true })}
            />
            <Label htmlFor="reiniciarAnualContrato" className="cursor-pointer">
              Reiniciar numeración de contratos anualmente
            </Label>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

