import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuthStore } from "@/store/authStore";
import { apiService } from "@/services/api";

export type AccionPermiso = "listar" | "agregar" | "ver" | "editar" | "eliminar";

interface PermisosConfig {
  [pantalla: string]: {
    [nivel: string]: {
      [accion: string]: boolean;
    };
  };
}

// Estado global para compartir permisos entre componentes
let permisosGlobales: PermisosConfig = {};
let permisosLoaded = false;
let permisosLoading = false;
const permisosListeners: Set<() => void> = new Set();

function notifyListeners() {
  permisosListeners.forEach((listener) => listener());
}

async function loadPermisosGlobales() {
  if (permisosLoading || permisosLoaded) return;
  
  permisosLoading = true;
  try {
    const config = await apiService.getConfiguracionSistema();
    const configData = (config as any)?.data || config || {};
    permisosGlobales = configData.permisos_pantallas || {};
    permisosLoaded = true;
  } catch (err) {
    // Si no hay permisos configurados, todos tienen acceso
    permisosGlobales = {};
    permisosLoaded = true;
  } finally {
    permisosLoading = false;
    notifyListeners();
  }
}

// Función para forzar recarga (útil después de cambios en configuración)
export function recargarPermisosGlobales() {
  permisosLoaded = false;
  permisosLoading = false;
  return loadPermisosGlobales();
}

export function usePermisos() {
  const { user } = useAuthStore();
  const [, forceUpdate] = useState({});

  // Suscribirse a cambios en permisos globales
  useEffect(() => {
    const listener = () => forceUpdate({});
    permisosListeners.add(listener);
    
    // Cargar permisos si no están cargados
    if (!permisosLoaded && !permisosLoading) {
      loadPermisosGlobales();
    }

    return () => {
      permisosListeners.delete(listener);
    };
  }, []);

  // Determinar estado de carga
  const loading = !permisosLoaded;

  const tienePermiso = useCallback(
    (pantallaId: string, accion: AccionPermiso = "listar"): boolean => {
      const nivelUsuario =
        user?.nivelAcceso ||
        (user as { nivel_acceso?: number })?.nivel_acceso ||
        4;

      // Administrador siempre tiene acceso total
      if (nivelUsuario === 1) {
        return true;
      }

      // IMPORTANTE: Si los permisos aún no cargaron, NO dar acceso por defecto
      // Esto previene el "flash" de contenido que luego desaparece
      if (!permisosLoaded) {
        return false;
      }

      // Si no hay permisos configurados (objeto vacío), todos tienen acceso
      if (Object.keys(permisosGlobales).length === 0) {
        return true;
      }

      // Obtener permisos de la pantalla
      const pantallaPermisos = permisosGlobales[pantallaId];
      if (!pantallaPermisos) {
        // Si la pantalla no tiene permisos configurados, todos tienen acceso
        return true;
      }

      // Obtener permisos del nivel de acceso del usuario
      const nivelPermisos = pantallaPermisos[nivelUsuario.toString()];
      if (!nivelPermisos) {
        // Si el nivel no tiene permisos configurados para esta pantalla, no tiene acceso
        return false;
      }

      // Verificar si la acción está permitida
      return nivelPermisos[accion] === true;
    },
    [user]
  );

  // Función helper para obtener todos los permisos de una pantalla
  const obtenerPermisosPantalla = useCallback(
    (pantallaId: string) => {
      return {
        listar: tienePermiso(pantallaId, "listar"),
        agregar: tienePermiso(pantallaId, "agregar"),
        ver: tienePermiso(pantallaId, "ver"),
        editar: tienePermiso(pantallaId, "editar"),
        eliminar: tienePermiso(pantallaId, "eliminar"),
      };
    },
    [tienePermiso]
  );

  // Nivel de acceso del usuario actual
  const nivelAccesoUsuario = useMemo(() => {
    return (
      user?.nivelAcceso ||
      (user as { nivel_acceso?: number })?.nivel_acceso ||
      4
    );
  }, [user]);

  // Es administrador?
  const esAdmin = nivelAccesoUsuario === 1;

  return {
    tienePermiso,
    obtenerPermisosPantalla,
    permisos: permisosGlobales,
    loading,
    esAdmin,
    nivelAccesoUsuario,
    reloadPermisos: recargarPermisosGlobales,
  };
}

