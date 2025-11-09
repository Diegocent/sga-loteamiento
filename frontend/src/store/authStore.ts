import { create } from "zustand";
import { persist } from "zustand/middleware";
import { apiService } from "@/services/api";

interface User {
  id: string;
  usuario: string;
  nombre: string;
  iniciales: string;
  nivelAcceso: 1 | 2 | 3 | 4;
  activo: boolean;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  login: (usuario: string, password: string) => Promise<boolean>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      login: async (usuario: string, password: string) => {
        try {
          const resp: any = await apiService.login(usuario, password);
          // resp expected: { token: string, usuario: {...} }
          if (resp && resp.token) {
            // store token for ApiService
            try {
              localStorage.setItem("auth_token", resp.token);
              // optional: store user in localStorage too
              localStorage.setItem("auth_user", JSON.stringify(resp.usuario));
            } catch (e) {
              // ignore localStorage errors
            }
            set({ user: resp.usuario, isAuthenticated: true });
            return true;
          }
          return false;
        } catch (err) {
          console.error("Login error:", err);
          return false;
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
    }
  )
);
