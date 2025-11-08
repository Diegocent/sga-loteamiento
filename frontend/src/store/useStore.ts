import { create } from "zustand";
import type { Usuario } from "@/types";

interface AppState {
  currentUser: Usuario | null;
  setCurrentUser: (user: Usuario | null) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
}

export const useStore = create<AppState>((set) => ({
  currentUser: {
    id: "1",
    usuario: "admin",
    nombre: "Administrador",
    iniciales: "ADM",
    nivelAcceso: 1,
    activo: true,
  },
  setCurrentUser: (user) => set({ currentUser: user }),
  isLoading: false,
  setIsLoading: (loading) => set({ isLoading: loading }),
}));
