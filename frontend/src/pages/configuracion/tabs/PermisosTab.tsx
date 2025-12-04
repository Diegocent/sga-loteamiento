"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  permisos: Record<string, Record<string, Record<string, boolean>>>; // pantalla -> nivel -> accion -> boolean
  onPermisosChange: (pantalla: string, nivel: number, accion: string, checked: boolean) => void;
}

const ACCIONES = [
  { id: "listar", nombre: "Listar" },
  { id: "agregar", nombre: "Agregar" },
  { id: "ver", nombre: "Ver" },
  { id: "editar", nombre: "Editar" },
  { id: "eliminar", nombre: "Eliminar" },
];

export function PermisosTab({
  pantallas,
  nivelesAcceso,
  permisos,
  onPermisosChange,
}: PermisosTabProps) {
  const [pantallaSeleccionada, setPantallaSeleccionada] = useState<string>("");
  const [nivelSeleccionado, setNivelSeleccionado] = useState<number | null>(null);

  // Si no hay pantalla o nivel seleccionado, mostrar mensaje
  if (!pantallaSeleccionada || nivelSeleccionado === null) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Configuración de Permisos</CardTitle>
          <CardDescription>
            Seleccione una pantalla y un nivel de acceso para configurar permisos
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="pantalla">Pantalla</Label>
              <Select value={pantallaSeleccionada} onValueChange={setPantallaSeleccionada}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar pantalla" />
                </SelectTrigger>
                <SelectContent>
                  {pantallas.map((pantalla) => (
                    <SelectItem key={pantalla.id} value={pantalla.id}>
                      {pantalla.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="nivel">Nivel de Acceso</Label>
              <Select
                value={nivelSeleccionado?.toString() || ""}
                onValueChange={(value) => setNivelSeleccionado(Number(value))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar nivel" />
                </SelectTrigger>
                <SelectContent>
                  {nivelesAcceso
                    .filter((nivel) => nivel.id !== 1) // Excluir administrador
                    .map((nivel) => (
                      <SelectItem key={nivel.id} value={nivel.id.toString()}>
                        {nivel.nombre}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="text-sm text-muted-foreground">
            <p className="font-semibold mb-2">Nota:</p>
            <p>• El administrador (nivel 1) tiene acceso total irrebocable a todas las pantallas.</p>
            <p>• Seleccione una pantalla y un nivel de acceso para configurar permisos específicos.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Obtener permisos actuales para la pantalla y nivel seleccionados
  const permisosActuales =
    permisos[pantallaSeleccionada]?.[nivelSeleccionado.toString()] || {};

  const pantallaNombre = pantallas.find((p) => p.id === pantallaSeleccionada)?.nombre || "";
  const nivelNombre = nivelesAcceso.find((n) => n.id === nivelSeleccionado)?.nombre || "";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Configuración de Permisos</CardTitle>
        <CardDescription>
          Configurar permisos para: <strong>{pantallaNombre}</strong> - Nivel:{" "}
          <strong>{nivelNombre}</strong>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="pantalla">Pantalla</Label>
            <Select value={pantallaSeleccionada} onValueChange={setPantallaSeleccionada}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pantallas.map((pantalla) => (
                  <SelectItem key={pantalla.id} value={pantalla.id}>
                    {pantalla.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="nivel">Nivel de Acceso</Label>
            <Select
              value={nivelSeleccionado?.toString() || ""}
              onValueChange={(value) => setNivelSeleccionado(Number(value))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {nivelesAcceso
                  .filter((nivel) => nivel.id !== 1) // Excluir administrador
                  .map((nivel) => (
                    <SelectItem key={nivel.id} value={nivel.id.toString()}>
                      {nivel.nombre}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="border-t pt-4">
          <Label className="text-lg font-semibold mb-4 block">Permisos Disponibles</Label>
          <div className="space-y-3">
            {ACCIONES.map((accion) => (
              <div key={accion.id} className="flex items-center space-x-2">
                <Checkbox
                  id={`permiso-${accion.id}`}
                  checked={permisosActuales[accion.id] || false}
                  onCheckedChange={(checked) =>
                    onPermisosChange(
                      pantallaSeleccionada,
                      nivelSeleccionado,
                      accion.id,
                      checked === true
                    )
                  }
                />
                <Label htmlFor={`permiso-${accion.id}`} className="cursor-pointer font-normal">
                  {accion.nombre}
                </Label>
              </div>
            ))}
          </div>
        </div>

        <div className="text-sm text-muted-foreground border-t pt-4">
          <p className="font-semibold mb-2">Información:</p>
          <p>• Marque las acciones permitidas para este nivel de acceso en esta pantalla.</p>
          <p>• Los cambios se guardan al hacer clic en "Guardar Configuración".</p>
        </div>
      </CardContent>
    </Card>
  );
}
