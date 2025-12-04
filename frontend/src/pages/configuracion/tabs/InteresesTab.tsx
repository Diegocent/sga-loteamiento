"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { NumberInput } from "@/components/ui/number-input";

interface InteresesTabProps {
  intereses: Array<{ id: number; porcentaje: number; descripcion?: string }>;
  newInteres: number | string;
  loading: boolean;
  onNewInteresChange: (value: number | string) => void;
  onAddInteres: () => void;
  onRemoveInteres: (index: number) => void;
}

export function InteresesTab({
  intereses,
  newInteres,
  loading,
  onNewInteresChange,
  onAddInteres,
  onRemoveInteres,
}: InteresesTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Configuración de Intereses</CardTitle>
        <CardDescription>Agregar / eliminar porcentajes de interés usados por el sistema</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="nuevoInteres">Agregar porcentaje de interés</Label>
            <div className="flex gap-2">
              <NumberInput
                id="nuevoInteres"
                value={newInteres}
                onChange={(value) => onNewInteresChange(value)}
                placeholder="0"
              />
              <span className="flex items-center text-sm text-muted-foreground">%</span>
              <Button onClick={onAddInteres}>Agregar</Button>
            </div>
          </div>
          <div />
        </div>

        <div>
          <Label>Intereses configurados</Label>
          <div className="mt-2 space-y-2">
            {loading && <div className="text-sm text-muted-foreground">Cargando...</div>}
            {!loading && intereses.length === 0 && (
              <div className="text-sm text-muted-foreground">No hay intereses configurados</div>
            )}
            {intereses.map((i) => (
              <div
                key={i.id}
                className="flex items-center justify-between bg-slate-50 p-2 rounded"
              >
                <div>{i.porcentaje}% {i.descripcion ? `- ${i.descripcion}` : ''}</div>
                <div>
                  <Button variant="ghost" size="sm" onClick={() => onRemoveInteres(intereses.indexOf(i))}>
                    Eliminar
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

