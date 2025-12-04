import { useState, useEffect } from "react";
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

export function usePermisos() {
  const { user } = useAuthStore();
  const [permisos, setPermisos] = useState<PermisosConfig>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPermisos();
  }, []);

  async function loadPermisos() {
    try {
      const config = await apiService.getConfiguracionSistema();
      const configData = (config as any)?.data || config || {};
      setPermisos(configData.permisos_pantallas || {});
    } catch (err) {
      // Si no hay permisos configurados, todos tienen acceso
      setPermisos({});
    } finally {
      setLoading(false);
    }
  }

  function tienePermiso(
    pantallaId: string,
    accion: AccionPermiso = "listar"
  ): boolean {
    const nivelUsuario = user?.nivelAcceso || (user as { nivel_acceso?: number })?.nivel_acceso || 4;

    // Administrador siempre tiene acceso total
    if (nivelUsuario === 1) {
      return true;
    }

    // Si no hay permisos configurados, todos tienen acceso
    if (Object.keys(permisos).length === 0) {
      return true;
    }

    // Obtener permisos de la pantalla
    const pantallaPermisos = permisos[pantallaId];
    if (!pantallaPermisos) {
      // Si la pantalla no tiene permisos configurados, todos tienen acceso
      return true;
    }

    // Obtener permisos del nivel de acceso del usuario
    const nivelPermisos = pantallaPermisos[nivelUsuario.toString()];
    if (!nivelPermisos) {
      // Si el nivel no tiene permisos configurados, no tiene acceso
      return false;
    }

    // Verificar si la acción está permitida
    return nivelPermisos[accion] === true;
  }

  return {
    tienePermiso,
    permisos,
    loading,
    reloadPermisos: loadPermisos,
  };
}

