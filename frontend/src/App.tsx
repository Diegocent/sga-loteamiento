import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { MainLayout } from "@/components/layout/MainLayout";
import { Login } from "@/pages/Login";
import { Dashboard } from "@/pages/Dashboard";
import { RegistroVenta } from "@/pages/ventas/RegistroVenta";
import { GestionCobranzas } from "@/pages/cobranzas/GestionCobranzas";
import { CierreCaja } from "@/pages/tesoreria/CierreCaja";
import { Catalogos } from "@/pages/catalogos/Catalogos";
import { Reportes } from "@/pages/reportes/Reportes";
import { Configuracion } from "@/pages/configuracion/Configuracion";
import { PdfPreviewDialog } from "@/components/PdfPreviewDialog";

function App() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const hasHydrated = useAuthStore((state) => state._hasHydrated);

  // Fallback: si tras 1.5s no se ha rehidratado (p. ej. sin localStorage), mostrar app igualmente
  useEffect(() => {
    const t = setTimeout(() => {
      if (!useAuthStore.getState()._hasHydrated) {
        useAuthStore.setState({ _hasHydrated: true });
      }
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  // No decidir rutas ni auth hasta que persist haya rehidratado desde localStorage.
  // Evita el parpadeo a negro (redirect a login y desmontaje de toda la app).
  if (!hasHydrated) {
    return (
      <div
        className="min-h-screen w-full flex items-center justify-center"
        style={{ backgroundColor: "#ffffff", color: "#111827" }}
      >
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
          style={{ borderColor: "#3b82f6", borderTopColor: "transparent" }}
        />
      </div>
    );
  }

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <PdfPreviewDialog />
      <Routes>
        <Route
          path="/login"
          element={isAuthenticated ? <Navigate to="/" replace /> : <Login />}
        />

        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <MainLayout>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/ventas" element={<RegistroVenta />} />
                  <Route path="/cobranzas" element={<GestionCobranzas />} />
                  <Route path="/cierre-caja" element={<CierreCaja />} />
                  <Route path="/catalogos" element={<Catalogos />} />
                  <Route path="/reportes" element={<Reportes />} />
                  <Route path="/configuracion" element={<Configuracion />} />
                </Routes>
              </MainLayout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
