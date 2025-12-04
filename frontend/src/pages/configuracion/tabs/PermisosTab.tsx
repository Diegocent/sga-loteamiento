"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface PermisosTabProps {
  pantallas: Array<{ id: string; nombre: string }>;
  nivelesAcceso: Array<{ id: number; nombre: string }>;
  permisos: Record<string, number[]>;
  onPermisosChange: (pantalla: string, nivel: number, checked: boolean) => void;
}

export function PermisosTab({
  pantallas,
  nivelesAcceso,
  permisos,
  onPermisosChange,
}: PermisosTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Configuración de Permisos</CardTitle>
        <CardDescription>Gestión de permisos por pantalla y nivel de acceso</CardDescription>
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
                <TableCell className="font-medium">{pantalla.nombre}</TableCell>
                {nivelesAcceso.map((nivel) => (
                  <TableCell key={nivel.id} className="text-center">
                    <Checkbox
                      checked={permisos[pantalla.id]?.includes(nivel.id) || false}
                      onCheckedChange={(checked) =>
                        onPermisosChange(pantalla.id, nivel.id, checked === true)
                      }
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

