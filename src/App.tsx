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

function App() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  return (
    <BrowserRouter>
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
