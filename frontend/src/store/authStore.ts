import { create } from "zustand";
import { persist } from "zustand/middleware";
import { apiService } from "@/services/api";

interface User {
  id: string;
  usuario: string;
  nombre: string;
  iniciales: string;
  nivelAcceso?: 1 | 2 | 3 | 4;
  nivel_acceso?: 1 | 2 | 3 | 4; // Campo del backend (snake_case)
  activo: boolean;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  /** Solo true después de que persist haya rehidratado desde localStorage; evita parpadeo a login */
  _hasHydrated: boolean;
  login: (usuario: string, password: string) => Promise<boolean>;
  logout: () => void;
}

// Función helper para normalizar el usuario
function normalizarUsuario(usuario: any): User | null {
  if (!usuario) return null;
  
  return {
    ...usuario,
    nivelAcceso: usuario.nivel_acceso || usuario.nivelAcceso || 4,
    id: String(usuario.id || ""),
    activo: usuario.activo !== undefined ? usuario.activo : true,
  };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      _hasHydrated: false,
      login: async (usuario: string, password: string) => {
        try {
          const resp: any = await apiService.login(usuario, password);
          // resp expected: { token: string, usuario: {...} }
          if (resp && resp.token) {
            // Normalizar el usuario: convertir nivel_acceso (snake_case) a nivelAcceso (camelCase)
            const usuarioNormalizado = normalizarUsuario(resp.usuario);
            
            // store token for ApiService
            try {
              localStorage.setItem("auth_token", resp.token);
              // optional: store user in localStorage too
              localStorage.setItem("auth_user", JSON.stringify(usuarioNormalizado));
            } catch (e) {
              // ignore localStorage errors
            }
            set({ user: usuarioNormalizado, isAuthenticated: true });
            return true;
          }
          return false;
        } catch (err: any) {
          // Propagar el error para que el componente Login pueda mostrar el mensaje específico
          console.error('[AuthStore] Error en login:', err);
          throw err;
        }
      },
      logout: () => {
        try {
          localStorage.removeItem("auth_token");
          localStorage.removeItem("auth_user");
        } catch (e) {
          // ignore
        }
        set({ user: null, isAuthenticated: false });
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        user: state.user ? normalizarUsuario(state.user) : null,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          console.warn("[AuthStore] Error rehidratando sesión:", error);
        }
        if (state?.user) {
          state.user = normalizarUsuario(state.user);
        }
        useAuthStore.setState({ _hasHydrated: true });
      },
    }
  )
);

// Asegurar rehidratación en Tauri/WebView (evita pantalla en blanco si onRehydrateStorage no dispara).
if (typeof window !== "undefined") {
  const markHydrated = () => useAuthStore.setState({ _hasHydrated: true });
  useAuthStore.persist.onFinishHydration(markHydrated);
  window.setTimeout(markHydrated, 800);
}
