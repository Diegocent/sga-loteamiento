"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  permisos: Record<string, Record<string, Record<string, boolean>>>; // pantalla -> nivel -> accion -> boolean
  onPermisosChange: (pantalla: string, nivel: number, accion: string, checked: boolean) => void;
}

const ACCIONES = [
  { id: "listar", nombre: "Listar", corto: "L" },
  { id: "agregar", nombre: "Agregar", corto: "A" },
  { id: "ver", nombre: "Ver", corto: "V" },
  { id: "editar", nombre: "Editar", corto: "E" },
  { id: "eliminar", nombre: "Eliminar", corto: "X" },
];

export function PermisosTab({
  pantallas,
  nivelesAcceso,
  permisos,
  onPermisosChange,
}: PermisosTabProps) {
  // Roles editables (excluir Administrador = 1)
  const rolesEditables = nivelesAcceso.filter((n) => n.id !== 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Permisos por pantalla y rol</CardTitle>
        <CardDescription>
          Marque o desmarque los permisos por pantalla y nivel de acceso. El administrador tiene acceso total y no se muestra aquí.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[180px] font-semibold sticky left-0 bg-muted/50 z-10">
                  Pantalla
                </TableHead>
                {rolesEditables.map((rol) => (
                  <TableHead key={rol.id} className="text-center whitespace-nowrap bg-muted/30">
                    <span className="font-semibold">{rol.nombre}</span>
                    <div className="flex gap-2 justify-center mt-1 text-xs font-normal text-muted-foreground">
                      {ACCIONES.map((a) => (
                        <span key={a.id} className="inline-block w-6 text-center" title={a.nombre}>
                          {a.corto}
                        </span>
                      ))}
                    </div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pantallas.map((pantalla) => (
                <TableRow key={pantalla.id}>
                  <TableCell className="font-medium sticky left-0 bg-background z-10 border-r">
                    {pantalla.nombre}
                  </TableCell>
                  {rolesEditables.map((rol) => {
                    const permisosRol = permisos[pantalla.id]?.[rol.id.toString()] ?? {};
                    return (
                      <TableCell key={rol.id} className="py-2">
                        <div className="flex gap-2 justify-center flex-wrap">
                          {ACCIONES.map((accion) => (
                            <div
                              key={accion.id}
                              className="flex items-center space-x-1"
                              title={`${pantalla.nombre} – ${rol.nombre}: ${accion.nombre}`}
                            >
                              <Checkbox
                                id={`perm-${pantalla.id}-${rol.id}-${accion.id}`}
                                checked={!!permisosRol[accion.id]}
                                onCheckedChange={(checked) =>
                                  onPermisosChange(
                                    pantalla.id,
                                    rol.id,
                                    accion.id,
                                    checked === true
                                  )
                                }
                              />
                              <label
                                htmlFor={`perm-${pantalla.id}-${rol.id}-${accion.id}`}
                                className="text-xs cursor-pointer w-5 text-center select-none"
                              >
                                {accion.corto}
                              </label>
                            </div>
                          ))}
                        </div>
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="text-sm text-muted-foreground mt-4 border-t pt-4">
          <p className="font-semibold mb-1">Leyenda:</p>
          <p>L = Listar · A = Agregar · V = Ver · E = Editar · X = Eliminar</p>
          <p className="mt-2">Los cambios se aplican al hacer clic en &quot;Guardar Configuración&quot;.</p>
        </div>
      </CardContent>
    </Card>
  );
}
