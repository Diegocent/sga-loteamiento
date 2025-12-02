"use client";

import type { ReactNode } from "react";
import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  X,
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
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { apiService } from "@/services/api";

interface MainLayoutProps {
  children: ReactNode;
}

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard, keywords: ["dashboard", "inicio", "principal", "estadísticas"] },
  { name: "Gestión Comercial", href: "/ventas", icon: ShoppingCart, keywords: ["ventas", "comercial", "venta", "lote", "lotes"] },
  { name: "Tesorería", href: "/cobranzas", icon: Wallet, keywords: ["cobranzas", "tesorería", "pago", "pagos", "cuota", "cuotas"] },
  { name: "Cierre de Caja", href: "/cierre-caja", icon: DollarSign, keywords: ["cierre", "caja", "planilla"] },
  { name: "Catálogos", href: "/catalogos", icon: Database, keywords: ["catálogos", "catalogos", "cliente", "clientes", "vendedor", "vendedores", "fracción", "fracciones", "manzana", "manzanas"] },
  { name: "Reportes", href: "/reportes", icon: FileText, keywords: ["reportes", "reporte", "estado", "cuenta", "comisión"] },
  { name: "Configuración", href: "/configuracion", icon: Settings, keywords: ["configuración", "configuracion", "config", "ajustes"] },
];

export function MainLayout({ children }: MainLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [openSearch, setOpenSearch] = useState(false);
  const [permisos, setPermisos] = useState<Record<string, number[]>>({});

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
    }
  }

  function tienePermiso(pantallaId: string): boolean {
    const nivelUsuario = user?.nivelAcceso || 4;
    
    // Si no hay permisos configurados, todos tienen acceso
    if (Object.keys(permisos).length === 0) {
      return true;
    }

    const permisosPantalla = permisos[pantallaId] || [];
    
    // Si la pantalla no tiene permisos configurados, todos tienen acceso
    if (permisosPantalla.length === 0) {
      return true;
    }

    // Verificar si el nivel del usuario está en los permisos
    return permisosPantalla.includes(nivelUsuario);
  }

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const filteredNavigation = navigation.filter((item) => {
    const pantallaId = item.href === "/" ? "dashboard" : item.href.substring(1);
    return tienePermiso(pantallaId);
  });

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

      {/* Dialog de búsqueda */}
      <CommandDialog open={openSearch} onOpenChange={setOpenSearch}>
        <CommandInput placeholder="Buscar funcionalidad..." />
        <CommandList>
          <CommandEmpty>No se encontraron resultados.</CommandEmpty>
          {navigation.map((item) => {
            const pantallaId = item.href === "/" ? "dashboard" : item.href.substring(1);
            if (!tienePermiso(pantallaId)) return null;
            
            return (
              <CommandGroup key={item.href} heading={item.name}>
                <CommandItem
                  onSelect={() => {
                    navigate(item.href);
                    setOpenSearch(false);
                  }}
                >
                  <item.icon className="mr-2 h-4 w-4" />
                  <span>{item.name}</span>
                </CommandItem>
              </CommandGroup>
            );
          })}
        </CommandList>
      </CommandDialog>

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
