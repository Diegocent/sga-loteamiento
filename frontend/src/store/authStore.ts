import { create } from "zustand";
import { persist } from "zustand/middleware";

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
        // Simulación de login - conectar con backend
        // Usuario demo: admin / admin123
        if (usuario === "admin" && password === "admin123") {
          const user: User = {
            id: "1",
            usuario: "admin",
            nombre: "Administrador",
            iniciales: "ADM",
            nivelAcceso: 1,
            activo: true,
          };
          set({ user, isAuthenticated: true });
          return true;
        }
        return false;
      },
      logout: () => {
        set({ user: null, isAuthenticated: false });
      },
    }),
    {
      name: "auth-storage",
    }
  )
);
