import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Building2, Users, DollarSign, TrendingUp } from "lucide-react";
import { apiService } from "@/services/api";
import { formatCurrency } from "@/lib/utils";
import { usePermisos } from "@/hooks/usePermisos";

export function Dashboard() {
  const { tienePermiso } = usePermisos();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);

  // Verificar permisos
  const puedeListar = tienePermiso("dashboard", "listar");

  // Si no tiene permiso para listar, mostrar mensaje
  if (!puedeListar) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">No tiene permiso para acceder a esta sección</p>
        </div>
      </div>
    );
  }

  useEffect(() => {
    const cargarEstadisticas = async () => {
      try {
        setLoading(true);
        const data = await apiService.getDashboardEstadisticas();
        setStats(data);
      } catch (error) {
        // Error silencioso
      } finally {
        setLoading(false);
      }
    };
    cargarEstadisticas();
  }, []);

  if (loading || !stats) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Resumen general del sistema de gestión de loteamiento
          </p>
        </div>
        <div className="text-center py-8">Cargando...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Resumen general del sistema de gestión de loteamiento
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Lotes</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total_lotes || 0}</div>
            <p className="text-xs text-muted-foreground">
              {stats.lotes_vendidos_mes || 0} vendidos este mes
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Clientes Activos
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.clientes_activos || 0}</div>
            <p className="text-xs text-muted-foreground">
              {stats.cambio_clientes > 0 ? '+' : ''}{stats.cambio_clientes || 0}% respecto al mes anterior
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Ventas del Mes
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.ventas_mes || 0)}</div>
            <p className="text-xs text-muted-foreground">
              {stats.cambio_ventas > 0 ? '+' : ''}{stats.cambio_ventas || 0}% vs mes anterior
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cobranzas</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.cobranzas_mes || 0)}</div>
            <p className="text-xs text-muted-foreground">{stats.efectividad || 0}% de efectividad</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Ventas Recientes</CardTitle>
            <CardDescription>Últimas operaciones registradas</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {stats.ventas_recientes && stats.ventas_recientes.length > 0 ? (
                stats.ventas_recientes.map((venta: any) => (
                  <div
                    key={venta.id}
                    className="flex items-center justify-between border-b pb-2"
                  >
                    <div>
                      <p className="font-medium">
                        {venta.fraccion && venta.manzana && venta.lote 
                          ? `Fracción ${venta.fraccion} - Mz ${venta.manzana} - Lote ${venta.lote}`
                          : venta.numero_venta}
                      </p>
                      <p className="text-sm text-muted-foreground">{venta.cliente_nombre || 'Sin cliente'}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">
                        {formatCurrency(venta.precio || 0)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Hace {venta.dias_desde || 0} días
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No hay ventas recientes</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cuotas Vencidas</CardTitle>
            <CardDescription>Requieren atención inmediata</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {stats.cuotas_vencidas && stats.cuotas_vencidas.length > 0 ? (
                stats.cuotas_vencidas.map((cuota: any) => (
                  <div
                    key={cuota.id}
                    className="flex items-center justify-between border-b pb-2"
                  >
                    <div>
                      <p className="font-medium">{cuota.cliente_nombre || 'Sin cliente'}</p>
                      <p className="text-sm text-muted-foreground">
                        Cuota #{cuota.numero_cuota}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-destructive">
                        {formatCurrency(cuota.monto || 0)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {cuota.dias_vencida || 0} días vencida
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No hay cuotas vencidas</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
