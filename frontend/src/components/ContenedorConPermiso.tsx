"use client";

import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { usePermisos, type AccionPermiso } from "@/hooks/usePermisos";
import { AccesoDenegado } from "./AccesoDenegado";

interface ContenedorConPermisoProps {
  children: ReactNode;
  pantalla: string;
  accion?: AccionPermiso;
  mensajePersonalizado?: string;
  mostrarCargando?: boolean;
}

/**
 * Componente wrapper que verifica permisos antes de renderizar el contenido.
 * 
 * Uso:
 * ```tsx
 * <ContenedorConPermiso pantalla="ventas" accion="listar">
 *   <ContenidoDeLaPagina />
 * </ContenedorConPermiso>
 * ```
 * 
 * Este componente:
 * 1. Muestra un spinner mientras los permisos están cargando
 * 2. Muestra AccesoDenegado si el usuario no tiene permiso
 * 3. Renderiza los children si el usuario tiene permiso
 */
export function ContenedorConPermiso({
  children,
  pantalla,
  accion = "listar",
  mensajePersonalizado,
  mostrarCargando = true,
}: ContenedorConPermisoProps) {
  const { tienePermiso, loading } = usePermisos();

  // Mostrar loading mientras los permisos se cargan
  if (loading && mostrarCargando) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Verificando permisos...</p>
        </div>
      </div>
    );
  }

  // Verificar permiso
  const tieneAcceso = tienePermiso(pantalla, accion);

  if (!tieneAcceso) {
    return (
      <AccesoDenegado
        mensaje={
          mensajePersonalizado ||
          `No tiene permisos para ${obtenerDescripcionAccion(accion)} en esta sección.`
        }
      />
    );
  }

  return <>{children}</>;
}

/**
 * Hook helper para verificar múltiples permisos en una página
 * Retorna un objeto con los permisos y el estado de carga
 */
export function usePermisosConCarga(pantalla: string) {
  const { tienePermiso, loading, permisos } = usePermisos();

  return {
    loading,
    permisos: {
      listar: tienePermiso(pantalla, "listar"),
      agregar: tienePermiso(pantalla, "agregar"),
      ver: tienePermiso(pantalla, "ver"),
      editar: tienePermiso(pantalla, "editar"),
      eliminar: tienePermiso(pantalla, "eliminar"),
    },
    tienePermiso: (accion: AccionPermiso) => tienePermiso(pantalla, accion),
    permisosRaw: permisos,
  };
}

function obtenerDescripcionAccion(accion: AccionPermiso): string {
  const descripciones: Record<AccionPermiso, string> = {
    listar: "ver",
    agregar: "agregar registros",
    ver: "ver detalles",
    editar: "editar registros",
    eliminar: "eliminar registros",
  };
  return descripciones[accion] || accion;
}
