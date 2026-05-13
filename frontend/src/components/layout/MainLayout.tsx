"use client";

import type { ReactNode } from "react";
import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  ShoppingCart,
  Wallet,
  Database,
  FileText,
  Settings,
  Building2,
  LogOut,
  User,
  DollarSign,
  Search,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePermisos } from "@/hooks/usePermisos";
import { NotificationBanner } from "@/lib/notification";

interface MainLayoutProps {
  children: ReactNode;
}

// Funcionalidades internas de cada pantalla
const funcionalidades = [
  // Dashboard
  { name: "Dashboard", href: "/", keywords: ["dashboard", "inicio", "resumen", "estadísticas", "estadisticas"] },
  
  // Ventas
  { name: "Nueva Venta", href: "/ventas", keywords: ["venta", "ventas", "nueva venta", "registrar venta", "comercial", "gestión comercial", "gestion comercial"] },
  { name: "Lista de Ventas", href: "/ventas", keywords: ["ventas", "lista ventas", "registro ventas", "historial ventas"] },
  { name: "Editar Venta", href: "/ventas", keywords: ["editar venta", "modificar venta", "actualizar venta"] },
  { name: "Ver Venta", href: "/ventas", keywords: ["ver venta", "detalle venta", "detalles venta"] },
  { name: "Contrato de Venta", href: "/ventas", keywords: ["contrato", "contratos", "imprimir contrato"] },
  
  // Cobranzas
  { name: "Nuevo Cobro", href: "/cobranzas", keywords: ["cobro", "cobros", "cobranza", "cobranzas", "nuevo cobro", "registrar cobro", "pago", "pagos", "tesorería", "tesoreria"] },
  { name: "Lista de Cobranzas", href: "/cobranzas", keywords: ["cobranzas", "lista cobranzas", "historial cobros", "recibos"] },
  { name: "Anular Cobranza", href: "/cobranzas", keywords: ["anular cobro", "anular cobranza", "cancelar cobro"] },
  { name: "Imprimir Factura", href: "/cobranzas", keywords: ["factura", "facturas", "imprimir factura", "recibo"] },
  { name: "Estado de Cuenta", href: "/cobranzas", keywords: ["estado cuenta", "estado de cuenta", "resumen pagos"] },
  
  // Cierre de Caja
  { name: "Cierre de Caja", href: "/cierre-caja", keywords: ["cierre", "cierre caja", "cierre de caja", "planilla", "planilla caja"] },
  { name: "Imprimir Planilla", href: "/cierre-caja", keywords: ["imprimir planilla", "planilla caja", "reporte caja"] },
  
  // Catálogos
  { name: "Fracciones", href: "/catalogos", keywords: ["fracción", "fracciones", "fraccion", "fracciones"] },
  { name: "Lotes", href: "/catalogos", keywords: ["lote", "lotes", "terreno", "terrenos"] },
  { name: "Clientes", href: "/catalogos", keywords: ["cliente", "clientes", "comprador", "compradores"] },
  { name: "Vendedores", href: "/catalogos", keywords: ["vendedor", "vendedores", "agente", "agentes"] },
  { name: "Comisiones", href: "/catalogos", keywords: ["comisión", "comisiones", "comision", "comisiones"] },
  { name: "Usuarios", href: "/catalogos", keywords: ["usuario", "usuarios", "usuario sistema", "administrador"] },
  
  // Reportes
  { name: "Estado de Cuenta", href: "/reportes", keywords: ["reporte estado cuenta", "estado cuenta", "resumen pagos"] },
  { name: "Clientes Atrasados", href: "/reportes", keywords: ["clientes atrasados", "morosos", "deudores", "atrasos"] },
  { name: "Comisión Vendedores", href: "/reportes", keywords: ["comisión vendedores", "comision vendedores", "liquidación comisión", "liquidacion comision"] },
  { name: "Registro de Lotes", href: "/reportes", keywords: ["registro lotes", "historial lotes", "lotes vendidos"] },
  { name: "Ventas por Período", href: "/reportes", keywords: ["ventas periodo", "ventas período", "ventas por periodo"] },
  { name: "Cobranzas por Período", href: "/reportes", keywords: ["cobranzas periodo", "cobranzas período", "cobranzas por periodo"] },
  { name: "Lotes Disponibles", href: "/reportes", keywords: ["lotes disponibles", "lotes libres", "inventario lotes"] },
  { name: "Consulta Transferencias", href: "/reportes", keywords: ["transferencias", "consulta transferencias"] },
  { name: "Planilla de Caja", href: "/reportes", keywords: ["planilla caja", "reporte caja", "cierre caja"] },
  { name: "Cobranzas Realizadas", href: "/reportes", keywords: ["cobranzas realizadas", "pagos realizados"] },
  { name: "Consulta Vencimientos", href: "/reportes", keywords: ["vencimientos", "cuotas vencidas", "vencidas"] },
  { name: "Rendición Propietario", href: "/reportes", keywords: ["rendición", "rendicion", "propietario"] },
  { name: "Presupuesto Cobranza", href: "/reportes", keywords: ["presupuesto", "presupuesto cobranza"] },
  { name: "Clientes por Fracción", href: "/reportes", keywords: ["clientes fracción", "clientes fraccion"] },
  { name: "Consulta Fracciones", href: "/reportes", keywords: ["consulta fracciones", "fracciones"] },
  { name: "Cuadro Anual Ingresos", href: "/reportes", keywords: ["cuadro anual", "ingresos anuales", "resumen anual"] },
  { name: "Documentos a Cobrar", href: "/reportes", keywords: ["documentos cobrar", "por cobrar"] },
  
  // Configuración
  { name: "Configuración", href: "/configuracion", keywords: ["configuración", "configuracion", "config", "ajustes", "settings"] },
  { name: "Intereses", href: "/configuracion", keywords: ["interés", "intereses", "interes", "tasa interés", "tasa interes"] },
  { name: "Numeradores", href: "/configuracion", keywords: ["numerador", "numeradores", "número factura", "numero factura", "número contrato", "numero contrato"] },
  { name: "Backup", href: "/configuracion", keywords: ["backup", "respaldo", "copia seguridad"] },
  { name: "Permisos", href: "/configuracion", keywords: ["permiso", "permisos", "acceso", "nivel acceso"] },
  { name: "Contratos", href: "/configuracion", keywords: ["contrato", "contratos", "plantilla contrato"] },
  { name: "Países", href: "/configuracion", keywords: ["país", "paises", "pais", "países"] },
];

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard, keywords: ["dashboard", "inicio", "principal", "estadísticas"] },
  { name: "Gestión Comercial", href: "/ventas", icon: ShoppingCart, keywords: ["ventas", "comercial", "venta", "lote", "lotes"] },
  { name: "Tesorería", href: "/cobranzas", icon: Wallet, keywords: ["cobranzas", "tesorería", "pago", "pagos", "cuota", "cuotas"] },
  { name: "Cierre de Caja", href: "/cierre-caja", icon: DollarSign, keywords: ["cierre", "caja", "planilla"] },
  { name: "Base de Datos", href: "/catalogos", icon: Database, keywords: ["base de datos", "base datos", "catalogos", "catálogos", "cliente", "clientes", "vendedor", "vendedores", "fracción", "fracciones", "manzana", "manzanas"] },
  { name: "Reportes", href: "/reportes", icon: FileText, keywords: ["reportes", "reporte", "estado", "cuenta", "comisión"] },
  { name: "Configuración", href: "/configuracion", icon: Settings, keywords: ["configuración", "configuracion", "config", "ajustes"] },
];

function normalizeForSearch(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

type LayoutSearchItem = {
  name: string;
  href: string;
  keywords: string[];
  icon: LucideIcon | null;
  type: "pantalla" | "funcionalidad";
};

export function MainLayout({ children }: MainLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [openSearch, setOpenSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  // Usar el hook de permisos unificado
  const { tienePermiso: tienePermisoHook, loading: permisosLoading } = usePermisos();

  // Función helper para verificar permiso de listar en una pantalla
  function tienePermiso(pantallaId: string): boolean {
    // Si aún está cargando, mostrar todo (se verificará en cada página)
    if (permisosLoading) {
      return true;
    }
    return tienePermisoHook(pantallaId, "listar");
  }

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const filteredNavigation = navigation.filter((item) => {
    // Dashboard siempre visible para todos los usuarios autenticados
    if (item.href === "/") {
      return true;
    }
    const pantallaId = item.href.substring(1);
    return tienePermiso(pantallaId);
  });

  const permittedSearchItems = useMemo((): LayoutSearchItem[] => {
    const allItems: LayoutSearchItem[] = [
      ...navigation.map((item) => ({
        name: item.name,
        href: item.href,
        keywords: item.keywords || [],
        icon: item.icon,
        type: "pantalla" as const,
      })),
      ...funcionalidades.map((func) => ({
        name: func.name,
        href: func.href,
        keywords: func.keywords || [],
        icon: null,
        type: "funcionalidad" as const,
      })),
    ];
    return allItems.filter((item) => {
      if (item.href === "/") return true;
      const pantallaId = item.href.substring(1);
      if (permisosLoading) return true;
      return tienePermisoHook(pantallaId, "listar");
    });
  }, [permisosLoading, tienePermisoHook]);

  const filteredSearchItems = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return permittedSearchItems;
    const nq = normalizeForSearch(q);
    return permittedSearchItems.filter(
      (item) =>
        normalizeForSearch(item.name).includes(nq) ||
        item.keywords.some((k) => normalizeForSearch(k).includes(nq)),
    );
  }, [permittedSearchItems, searchQuery]);

  const groupedSearchItems = useMemo(() => {
    const grouped: Record<string, LayoutSearchItem[]> = {};
    filteredSearchItems.forEach((item) => {
      if (!grouped[item.href]) grouped[item.href] = [];
      grouped[item.href].push(item);
    });
    return grouped;
  }, [filteredSearchItems]);

  useEffect(() => {
    if (!openSearch) setSearchQuery("");
  }, [openSearch]);

  useEffect(() => {
    if (!openSearch) return;
    const id = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [openSearch]);

  // Atajo de teclado para búsqueda (Ctrl+K)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpenSearch((open) => !open);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <NotificationBanner />
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">
              Sistema de Gestión de Loteamiento
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* Búsqueda */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpenSearch(true)}
              className="gap-2"
            >
              <Search className="h-4 w-4" />
              <span className="hidden md:inline">Buscar...</span>
              <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
                <span className="text-xs">Ctrl</span>K
              </kbd>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2">
                  <User className="h-4 w-4" />
                  <span>{user?.nombre}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium">{user?.nombre}</p>
                    <p className="text-xs text-muted-foreground">
                      @{user?.usuario}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Nivel:{" "}
                      {user?.nivelAcceso === 1
                        ? "Administrador"
                        : user?.nivelAcceso === 2
                        ? "Supervisor"
                        : user?.nivelAcceso === 3
                        ? "Operador"
                        : "Consulta"}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-red-600">
                  <LogOut className="mr-2 h-4 w-4" />
                  Cerrar Sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Dialog de búsqueda (lista nativa: compatible con WebView / Tauri) */}
      <Dialog open={openSearch} onOpenChange={setOpenSearch}>
        <DialogContent
          className={cn(
            "max-h-[85vh] max-w-xl gap-0 overflow-hidden border-0 p-0 shadow-2xl sm:rounded-lg",
          )}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogTitle className="sr-only">Buscar en el sistema</DialogTitle>
          <div className="flex flex-col overflow-hidden rounded-lg bg-background pt-12">
            <div className="flex items-center border-b px-3">
              <Search className="mr-2 h-5 w-5 shrink-0 opacity-50" />
              <input
                ref={searchInputRef}
                type="text"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                role="searchbox"
                aria-label="Buscar funcionalidad"
                placeholder="Buscar funcionalidad… (escribe o haz clic en un resultado)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex h-12 w-full bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
            <div className="max-h-[420px] overflow-y-auto px-2 py-3">
              {filteredSearchItems.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-8">
                  <Search className="h-8 w-8 text-muted-foreground/50" />
                  <p className="text-sm">No se encontraron resultados.</p>
                  <p className="text-xs text-muted-foreground">
                    Intenta con otro término de búsqueda
                  </p>
                </div>
              ) : (
                Object.entries(groupedSearchItems).map(([href, items]) => {
                  const pantalla = navigation.find((n) => n.href === href);
                  const pantallaName = pantalla?.name || href;
                  const PantallaIcon = pantalla?.icon;

                  return (
                    <div key={href} className="mb-4 last:mb-0">
                      <div className="flex items-center gap-2 px-2 py-2 text-xs font-semibold uppercase tracking-wide text-primary">
                        {PantallaIcon ? (
                          <PantallaIcon className="h-3.5 w-3.5 shrink-0" />
                        ) : null}
                        <span>{pantallaName}</span>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {items.map((item, idx) => {
                          const Icon = item.icon ?? PantallaIcon ?? null;
                          return (
                            <button
                              key={`${href}-${item.name}-${idx}`}
                              type="button"
                              className={cn(
                                "flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-2 text-left text-sm outline-none transition-colors",
                                "hover:bg-accent hover:text-accent-foreground",
                                "focus-visible:bg-accent focus-visible:text-accent-foreground",
                              )}
                              onPointerDown={(e) => e.preventDefault()}
                              onClick={() => {
                                navigate(item.href);
                                setOpenSearch(false);
                              }}
                            >
                              {Icon ? (
                                <Icon
                                  className={cn(
                                    "h-4 w-4 shrink-0 text-muted-foreground",
                                    item.icon ? "" : "opacity-50",
                                  )}
                                />
                              ) : (
                                <span className="h-4 w-4 shrink-0" aria-hidden />
                              )}
                              <span className="flex-1 truncate">{item.name}</span>
                              {item.type === "pantalla" ? (
                                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                                  Pantalla
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <div className="flex">
        {/* Sidebar */}
        <aside className="sticky top-16 h-[calc(100vh-4rem)] w-64 border-r bg-muted/40">
          <nav className="flex flex-col gap-1 p-4">
            {filteredNavigation.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
