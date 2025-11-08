import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CierreCaja } from "@/types";

interface CierreCajaState {
  cierres: CierreCaja[];
  ultimoCierre: CierreCaja | null;
  agregarCierre: (cierre: CierreCaja) => void;
  obtenerUltimoCierre: () => CierreCaja | null;
  marcarComoImpreso: (cierreId: string) => void;
}

export const useCierreCajaStore = create<CierreCajaState>()(
  persist(
    (set, get) => ({
      cierres: [],
      ultimoCierre: null,
      agregarCierre: (cierre) => {
        set((state) => ({
          cierres: [...state.cierres, cierre],
          ultimoCierre: cierre,
        }));
      },
      obtenerUltimoCierre: () => {
        const state = get();
        if (state.cierres.length === 0) return null;
        return state.cierres[state.cierres.length - 1];
      },
      marcarComoImpreso: (cierreId) => {
        set((state) => ({
          cierres: state.cierres.map((c) =>
            c.id === cierreId
              ? { ...c, impreso: true, fechaImpresion: new Date() }
              : c
          ),
        }));
      },
    }),
    {
      name: "cierre-caja-storage",
    }
  )
);
