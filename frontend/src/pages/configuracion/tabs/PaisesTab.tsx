"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

interface PaisesTabProps {
  countries: Array<{ id: number; nombre: string }>;
  newCountry: string;
  loading: boolean;
  onNewCountryChange: (value: string) => void;
  onAddCountry: () => void;
  onRemoveCountry: (index: number) => void;
}

export function PaisesTab({
  countries,
  newCountry,
  loading,
  onNewCountryChange,
  onAddCountry,
  onRemoveCountry,
}: PaisesTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Configuración de Países</CardTitle>
        <CardDescription>Agregar / eliminar países usados por el sistema</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="nuevoPais">Agregar país</Label>
            <div className="flex gap-2">
              <Input
                id="nuevoPais"
                value={newCountry}
                onChange={(e) => onNewCountryChange(e.target.value)}
                placeholder="Nombre del país"
              />
              <Button onClick={onAddCountry}>Agregar</Button>
            </div>
          </div>
          <div />
        </div>

        <div>
          <Label>Países configurados</Label>
          <div className="mt-2 space-y-2">
            {loading && <div className="text-sm text-muted-foreground">Cargando...</div>}
            {!loading && countries.length === 0 && (
              <div className="text-sm text-muted-foreground">No hay países configurados</div>
            )}
            {countries.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between bg-slate-50 p-2 rounded"
              >
                <div>{c.nombre}</div>
                <div>
                  <Button variant="ghost" size="sm" onClick={() => onRemoveCountry(countries.indexOf(c))}>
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

