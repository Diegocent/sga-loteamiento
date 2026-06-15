"use client";

import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Save, Check, X, Loader2 } from "lucide-react";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { apiService } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { usePermisos, recargarPermisosGlobales } from "@/hooks/usePermisos";
import { AccesoDenegado } from "@/components/AccesoDenegado";
import { DeduccionesTab } from "./tabs/DeduccionesTab";
import { InteresesTab } from "./tabs/InteresesTab";
import { NumeradoresTab } from "./tabs/NumeradoresTab";
import { BackupTab } from "./tabs/BackupTab";
import { PermisosTab } from "./tabs/PermisosTab";
import { ContratosTab } from "./tabs/ContratosTab";
import { PaisesTab } from "./tabs/PaisesTab";
import { FacturaTab } from "./tabs/FacturaTab";

export function Configuracion() {
  const { user } = useAuthStore();
  const { obtenerPermisosPantalla, loading: permisosLoading, esAdmin } = usePermisos();
  
  // El backend devuelve nivel_acceso (snake_case), normalizar a nivelAcceso
  const nivelAcceso = user?.nivelAcceso || (user as { nivel_acceso?: number })?.nivel_acceso || 4;
  const isAdmin = nivelAcceso === 1;
  
  // Obtener permisos de configuración
  const permisosConfiguracion = obtenerPermisosPantalla("configuracion");

  const [countries, setCountries] = useState<Array<{ id: number; nombre: string }>>([]);
  const [newCountry, setNewCountry] = useState("");
  const [intereses, setIntereses] = useState<Array<{ id: number; porcentaje: number; descripcion?: string }>>([]);
  const [newInteres, setNewInteres] = useState<number | string>("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("deducciones");
  
  // Notification state for toast
  const [notification, setNotification] = useState<{
    type: "success" | "error" | null;
    title?: string;
    message: string;
  }>({ type: null, message: "" });

  const showNotification = (
    type: "success" | "error",
    message?: string,
    title?: string
  ) => {
    if (type === "success") {
      setNotification({
        type,
        title: title ?? "Proceso Completado",
        message: message ?? "",
      });
    } else {
      setNotification({
        type,
        title: title ?? "Error",
        message: message ?? "",
      });
    }
    // Auto-hide after 5 seconds
    setTimeout(() => {
      setNotification({ type: null, message: "" });
    }, 5000);
  };

  // Estado de configuración
  const [config, setConfig] = useState({
    // Deducciones
    resolucion_deduccion: "",
    porcentaje_deduccion: 0,
    fecha_resolucion_deduccion: "",
    fecha_vigencia_deduccion: "",
    vigente_deduccion: true,


    // Numeradores - Facturas
    numero_factura_actual: "001-001-0000001",
    formato_numeracion: "001-001-0000000",
    reiniciar_anual: false,
    proximo_numero: "001-001-0000002",
    // Numeradores - Contratos
    numero_contrato_actual: "0000001",
    formato_numeracion_contrato: "0000000",
    reiniciar_anual_contrato: false,
    proximo_numero_contrato: "0000002",

    // Backup
    backup_automatico: "diario",
    hora_backup: "02:00",
    ubicacion_backup: "",
    comprimir_backup: true,
    backup_en_nube: false,
    ultimo_backup: "",

    // Permisos - Estructura: pantalla -> nivel -> accion -> boolean
    permisos_pantallas: {} as Record<string, Record<string, Record<string, boolean>>>,

    // Diseño factura preimpresa (bloques desde FacturaTab)
    layout_factura: [] as unknown[],
    factura_separacion_duplicado_cm: 0,
    factura_ancho_cm: 21.2,
    factura_alto_cm: 15,
  });

  // Pantallas disponibles para permisos
  const pantallas = [
    { id: "dashboard", nombre: "Dashboard" },
    { id: "ventas", nombre: "Gestión Comercial" },
    { id: "cobranzas", nombre: "Tesorería" },
    { id: "cierre-caja", nombre: "Cierre de Caja" },
    { id: "catalogos", nombre: "Base de Datos" },
    { id: "reportes", nombre: "Reportes" },
    { id: "configuracion", nombre: "Configuración" },
  ];

  const nivelesAcceso = [
    { id: 1, nombre: "Administrador" },
    { id: 2, nombre: "Supervisor" },
    { id: 3, nombre: "Operador" },
    { id: 4, nombre: "Consulta" },
  ];

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [configResp, paisesResp, interesesResp] = await Promise.all([
        apiService.getConfiguracionSistema(),
        apiService.getPaises(),
        apiService.getIntereses(),
      ]);

      const configData = ((configResp as { data?: Record<string, unknown> })?.data || configResp || {}) as Record<string, unknown>;
      
      // Calcular próximo número de factura y contrato
      const [facturaResp, contratoResp] = await Promise.all([
        apiService.getSiguienteNumeroFactura(),
        apiService.getSiguienteNumeroContrato(),
      ]);
      
      const proximoFactura = (facturaResp as { siguiente_numero?: string })?.siguiente_numero || (configData.proximo_numero as string) || '';
      const proximoContrato = (contratoResp as { siguiente_numero?: string })?.siguiente_numero || (configData.proximo_numero_contrato as string) || '';
      
      // Normalizar permisos_pantallas a la nueva estructura
      const permisosRaw = configData.permisos_pantallas || {};
      const permisosNormalizados: Record<string, Record<string, Record<string, boolean>>> = {};
      
      // Si viene en formato antiguo (pantalla -> number[]), convertir
      if (permisosRaw && typeof permisosRaw === 'object') {
        for (const [pantalla, valor] of Object.entries(permisosRaw)) {
          if (Array.isArray(valor)) {
            // Formato antiguo: convertir a nuevo formato
            permisosNormalizados[pantalla] = {};
            (valor as number[]).forEach((nivel) => {
              permisosNormalizados[pantalla][nivel.toString()] = {
                listar: true,
                agregar: true,
                ver: true,
                editar: true,
                eliminar: true,
              };
            });
          } else if (typeof valor === 'object') {
            // Formato nuevo: usar directamente
            permisosNormalizados[pantalla] = valor as Record<string, Record<string, boolean>>;
          }
        }
      }
      
      setConfig((prev) => ({
        ...prev,
        ...configData,
        proximo_numero: proximoFactura,
        proximo_numero_contrato: proximoContrato,
        permisos_pantallas: permisosNormalizados,
      }));

      const list = (paisesResp && ((paisesResp as { data?: Array<{ id: number; nombre: string }> }).data || paisesResp)) || [];
      setCountries(list as Array<{ id: number; nombre: string }>);
      
      const interesesList = (interesesResp && ((interesesResp as { data?: Array<{ id: number; porcentaje: number; descripcion?: string }> }).data || interesesResp)) || [];
      setIntereses(interesesList as Array<{ id: number; porcentaje: number; descripcion?: string }>);
    } catch (err: unknown) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function saveConfig() {
    if (!isAdmin) {
      showNotification("error", "Solo los administradores pueden guardar la configuración");
      return;
    }

    setSaving(true);
    try {
      await apiService.updateConfiguracionSistema(config);
      showNotification("success", "Configuración guardada correctamente");
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Error desconocido";
      showNotification("error", `Error al guardar: ${errorMessage}`);
    } finally {
      setSaving(false);
    }
  }

  async function ejecutarBackup(backupEnNube: boolean) {
    if (!isAdmin) {
      showNotification("error", "Solo los administradores pueden ejecutar backups");
      return;
    }

    setSaving(true);
    try {
      await apiService.ejecutarBackup(backupEnNube);
      showNotification("success", "Backup ejecutado correctamente");
      await loadData(); // Recargar para actualizar último backup
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Error desconocido";
      showNotification("error", `Error al ejecutar backup: ${errorMessage}`);
    } finally {
      setSaving(false);
    }
  }

  async function ejecutarRestore(archivo: File) {
    if (!isAdmin) {
      showNotification("error", "Solo los administradores pueden restaurar backups");
      return;
    }

    const confirmar = window.confirm(
      "¿Está seguro de restaurar este backup? Esto reemplazará la base de datos actual. " +
      "Se creará un respaldo automático de la base de datos actual antes de restaurar."
    );
    
    if (!confirmar) {
      return;
    }

    setSaving(true);
    try {
      await apiService.restaurarBackup(archivo);
      showNotification("success", "Backup restaurado correctamente. Por favor, reinicie la aplicación.");
      await loadData();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Error desconocido";
      showNotification("error", `Error al restaurar backup: ${errorMessage}`);
    } finally {
      setSaving(false);
    }
  }

  async function addCountry() {
    const val = newCountry.trim();
    if (!val) return;
    if (countries.find((c) => c.nombre === val)) return;
    try {
      setLoading(true);
      const created = await apiService.createPais({ nombre: val });
      const item = (created && ((created as { data?: { id: number; nombre: string } }).data || created)) || created;
      setCountries((s) => [item as { id: number; nombre: string }, ...s]);
      setNewCountry("");
    } catch (err: unknown) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function removeCountry(idx: number) {
    const c = countries[idx];
    if (!c) return;
    try {
      setLoading(true);
      await apiService.deletePais(c.id);
      setCountries((s) => s.filter((x) => x.id !== c.id));
    } catch (err: unknown) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function addInteres() {
    const val = Number(newInteres);
    if (!val || val <= 0) return;
    if (intereses.find((i) => i.porcentaje === val)) return;
    try {
      setLoading(true);
      const created = await apiService.createInteres({ porcentaje: val });
      const item = (created && ((created as { data?: { id: number; porcentaje: number; descripcion?: string } }).data || created)) || created;
      setIntereses((s) => [item as { id: number; porcentaje: number; descripcion?: string }, ...s].sort((a, b) => a.porcentaje - b.porcentaje));
      setNewInteres("");
    } catch (err: unknown) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function removeInteres(idx: number) {
    const i = intereses[idx];
    if (!i) return;
    try {
      setLoading(true);
      await apiService.deleteInteres(i.id);
      setIntereses((s) => s.filter((x) => x.id !== i.id));
    } catch (err: unknown) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  function togglePermiso(pantallaId: string, nivelId: number, accion: string, checked: boolean) {
    if (!isAdmin) return;

    setConfig((prev) => {
      const permisos = { ...prev.permisos_pantallas };
      
      // Inicializar estructura si no existe
      if (!permisos[pantallaId]) {
        permisos[pantallaId] = {};
      }
      if (!permisos[pantallaId][nivelId.toString()]) {
        permisos[pantallaId][nivelId.toString()] = {
          listar: false,
          agregar: false,
          ver: false,
          editar: false,
          eliminar: false,
        };
      }
      
      // Actualizar el permiso específico
      permisos[pantallaId][nivelId.toString()][accion] = checked;
      
      return { ...prev, permisos_pantallas: permisos };
    });
  }

  // Handler genérico para cambios de configuración
  const handleConfigChange = (updates: Record<string, unknown>) => {
    setConfig((prev) => ({ ...prev, ...updates }));
  };

  // Función para guardar config y recargar permisos globales
  const guardarYRecargarPermisos = async () => {
    await saveConfig();
    // Recargar permisos globales después de guardar cambios
    await recargarPermisosGlobales();
  };

  // Mostrar loading mientras verificamos permisos
  if (permisosLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Cargando...</p>
        </div>
      </div>
    );
  }

  // Si no tiene permiso para listar configuración, mostrar mensaje
  if (!permisosConfiguracion.listar) {
    return <AccesoDenegado />;
  }

  return (
    <div className="space-y-6">
      {notification.type && (
        <div className="fixed top-4 right-4 z-50 w-full max-w-sm px-4">
          <Alert
            className={
              notification.type === "success"
                ? "border border-green-600 bg-green-50"
                : undefined
            }
            variant={notification.type === "error" ? "destructive" : "default"}
          >
            {notification.type === "success" ? (
              <Check className="size-4 text-green-700" />
            ) : (
              <X className="size-4 text-destructive" />
            )}
            <AlertTitle>
              {notification.title ??
                (notification.type === "success" ? "Proceso Completado" : "Error")}
            </AlertTitle>
            <AlertDescription>{notification.message}</AlertDescription>
          </Alert>
        </div>
      )}
      
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Configuración del Sistema</h1>
        <p className="text-muted-foreground">
          Parámetros generales y configuración del sistema
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded">
          {error}
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-8">
          <TabsTrigger value="deducciones">Deducciones</TabsTrigger>
          <TabsTrigger value="intereses">Intereses</TabsTrigger>
          <TabsTrigger value="numeradores">Numeradores</TabsTrigger>
          <TabsTrigger value="backup">Backup</TabsTrigger>
          <TabsTrigger value="factura">Factura</TabsTrigger>
          <TabsTrigger value="permisos" disabled={!isAdmin}>
            Permisos
          </TabsTrigger>
          <TabsTrigger value="contratos">Contratos</TabsTrigger>
          <TabsTrigger value="paises">Países</TabsTrigger>
        </TabsList>
        {/* Factura */}
        <TabsContent value="factura">
          <FacturaTab
            layout={config.layout_factura as any[]}
            loading={saving || loading}
            separacionDuplicadoCm={Number(config.factura_separacion_duplicado_cm) || 0}
            onSeparacionDuplicadoCmChange={(cm) =>
              setConfig((prev) => ({ ...prev, factura_separacion_duplicado_cm: cm }))
            }
            anchoCm={Number(config.factura_ancho_cm) || 21.2}
            altoCm={Number(config.factura_alto_cm) || 15}
            onAnchoCmChange={(cm) => setConfig((prev) => ({ ...prev, factura_ancho_cm: cm }))}
            onAltoCmChange={(cm) => setConfig((prev) => ({ ...prev, factura_alto_cm: cm }))}
            onLayoutChange={(layout) => setConfig((prev) => ({ ...prev, layout_factura: layout }))}
            onGuardarLayout={async ({ layout, separacionDuplicadoCm, anchoCm, altoCm }) => {
              setConfig((prev) => ({
                ...prev,
                layout_factura: layout,
                factura_separacion_duplicado_cm: separacionDuplicadoCm,
                factura_ancho_cm: anchoCm,
                factura_alto_cm: altoCm,
              }));
              await apiService.updateConfiguracionSistema({
                layout_factura: layout,
                factura_separacion_duplicado_cm: separacionDuplicadoCm,
                factura_ancho_cm: anchoCm,
                factura_alto_cm: altoCm,
              });
              showNotification(
                "success",
                "Diseño de factura, tamaño y separación del duplicado guardados correctamente.",
              );
            }}
          />
        </TabsContent>

        {/* Deducciones */}
        <TabsContent value="deducciones">
          <DeduccionesTab
            config={{
              resolucion_deduccion: config.resolucion_deduccion,
              porcentaje_deduccion: config.porcentaje_deduccion,
              fecha_resolucion_deduccion: config.fecha_resolucion_deduccion,
              fecha_vigencia_deduccion: config.fecha_vigencia_deduccion,
              vigente_deduccion: config.vigente_deduccion,
            }}
            onConfigChange={handleConfigChange}
          />
        </TabsContent>

        {/* Intereses */}
        <TabsContent value="intereses">
          <InteresesTab
            intereses={intereses}
            newInteres={newInteres}
            loading={loading}
            onNewInteresChange={setNewInteres}
            onAddInteres={addInteres}
            onRemoveInteres={removeInteres}
          />
        </TabsContent>

        {/* Numeradores */}
        <TabsContent value="numeradores">
          <NumeradoresTab
            config={{
              numero_factura_actual: config.numero_factura_actual,
              formato_numeracion: config.formato_numeracion,
              reiniciar_anual: config.reiniciar_anual,
              proximo_numero: config.proximo_numero,
              numero_contrato_actual: config.numero_contrato_actual,
              formato_numeracion_contrato: config.formato_numeracion_contrato,
              reiniciar_anual_contrato: config.reiniciar_anual_contrato,
              proximo_numero_contrato: config.proximo_numero_contrato,
            }}
            onConfigChange={handleConfigChange}
          />
        </TabsContent>

        {/* Backup */}
        <TabsContent value="backup">
          <BackupTab
            config={{
              backup_automatico: config.backup_automatico,
              hora_backup: config.hora_backup,
              ubicacion_backup: config.ubicacion_backup,
              comprimir_backup: config.comprimir_backup,
              backup_en_nube: config.backup_en_nube,
              ultimo_backup: config.ultimo_backup,
            }}
            onConfigChange={handleConfigChange}
            onEjecutarBackup={ejecutarBackup}
            onRestaurarBackup={ejecutarRestore}
            saving={saving}
            showNotification={showNotification}
          />
        </TabsContent>

        {/* Permisos */}
        <TabsContent value="permisos">
          <PermisosTab
            pantallas={pantallas}
            nivelesAcceso={nivelesAcceso}
            permisos={config.permisos_pantallas}
            onPermisosChange={togglePermiso}
          />
        </TabsContent>

        {/* Contratos - Tiene su propio botón de guardar */}
        <TabsContent value="contratos">
          <ContratosTab />
        </TabsContent>

        {/* Países */}
        <TabsContent value="paises">
          <PaisesTab
            countries={countries}
            newCountry={newCountry}
            loading={loading}
            onNewCountryChange={setNewCountry}
            onAddCountry={addCountry}
            onRemoveCountry={removeCountry}
          />
        </TabsContent>
      </Tabs>

      {/* Botón de guardar solo para tabs que no son Contratos */}
      {activeTab !== "contratos" && (
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => loadData()}>
            Cancelar
          </Button>
          <Button onClick={guardarYRecargarPermisos} disabled={!isAdmin || saving}>
            <Save className="mr-2 h-4 w-4" />
            Guardar Configuración
          </Button>
        </div>
      )}
    </div>
  );
}
