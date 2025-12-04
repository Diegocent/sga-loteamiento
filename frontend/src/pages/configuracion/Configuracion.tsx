"use client";

import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Save } from "lucide-react";
import { apiService } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { DeduccionesTab } from "./tabs/DeduccionesTab";
import { IVAInteresesTab } from "./tabs/IVAInteresesTab";
import { NumeradoresTab } from "./tabs/NumeradoresTab";
import { BackupTab } from "./tabs/BackupTab";
import { PermisosTab } from "./tabs/PermisosTab";
import { ContratosTab } from "./tabs/ContratosTab";
import { PaisesTab } from "./tabs/PaisesTab";

export function Configuracion() {
  const { user } = useAuthStore();
  // El backend devuelve nivel_acceso (snake_case), normalizar a nivelAcceso
  const nivelAcceso = user?.nivelAcceso || (user as { nivel_acceso?: number })?.nivel_acceso || 4;
  const isAdmin = nivelAcceso === 1;

  const [countries, setCountries] = useState<Array<{ id: number; nombre: string }>>([]);
  const [newCountry, setNewCountry] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("deducciones");

  // Estado de configuración
  const [config, setConfig] = useState({
    // Deducciones
    resolucion_deduccion: "",
    porcentaje_deduccion: 0,
    fecha_resolucion_deduccion: "",
    fecha_vigencia_deduccion: "",
    vigente_deduccion: true,

    // IVA e Intereses
    iva_cuotas: 10,
    iva_intereses: 10,
    aplicar_desde: "",
    mantener_config_antigua: false,

    // Numeradores
    numero_factura_actual: "001-001-0000001",
    formato_numeracion: "001-001-0000000",
    reiniciar_anual: false,
    proximo_numero: "001-001-0000002",

    // Backup
    backup_automatico: "diario",
    hora_backup: "02:00",
    ubicacion_backup: "",
    comprimir_backup: true,
    ultimo_backup: "",

    // Permisos
    permisos_pantallas: {} as Record<string, number[]>,
  });

  // Pantallas disponibles para permisos
  const pantallas = [
    { id: "dashboard", nombre: "Dashboard" },
    { id: "ventas", nombre: "Gestión Comercial" },
    { id: "cobranzas", nombre: "Tesorería" },
    { id: "cierre-caja", nombre: "Cierre de Caja" },
    { id: "catalogos", nombre: "Catálogos" },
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
      const [configResp, paisesResp] = await Promise.all([
        apiService.getConfiguracionSistema(),
        apiService.getPaises(),
      ]);

      const configData = ((configResp as { data?: Record<string, unknown> })?.data || configResp || {}) as Record<string, unknown>;
      setConfig((prev) => ({
        ...prev,
        ...configData,
        permisos_pantallas: ((configData.permisos_pantallas as Record<string, number[]>) || {}) as Record<string, number[]>,
      }));

      const list = (paisesResp && ((paisesResp as { data?: Array<{ id: number; nombre: string }> }).data || paisesResp)) || [];
      setCountries(list as Array<{ id: number; nombre: string }>);
    } catch (err: unknown) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  async function saveConfig() {
    if (!isAdmin) {
      alert("Solo los administradores pueden guardar la configuración");
      return;
    }

    setSaving(true);
    try {
      await apiService.updateConfiguracionSistema(config);
      alert("Configuración guardada correctamente");
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Error desconocido";
      alert(`Error al guardar: ${errorMessage}`);
    } finally {
      setSaving(false);
    }
  }

  async function ejecutarBackup() {
    if (!isAdmin) {
      alert("Solo los administradores pueden ejecutar backups");
      return;
    }

    setSaving(true);
    try {
      await apiService.ejecutarBackup();
      alert("Backup ejecutado correctamente");
      await loadData(); // Recargar para actualizar último backup
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Error desconocido";
      alert(`Error al ejecutar backup: ${errorMessage}`);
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

  function togglePermiso(pantallaId: string, nivelId: number) {
    if (!isAdmin) return;

    setConfig((prev) => {
      const permisos = { ...prev.permisos_pantallas };
      const pantallaPermisos = permisos[pantallaId] || [];
      const index = pantallaPermisos.indexOf(nivelId);

      if (index >= 0) {
        pantallaPermisos.splice(index, 1);
      } else {
        pantallaPermisos.push(nivelId);
      }

      permisos[pantallaId] = pantallaPermisos;
      return { ...prev, permisos_pantallas: permisos };
    });
  }

  // Handler genérico para cambios de configuración
  const handleConfigChange = (updates: Record<string, unknown>) => {
    setConfig((prev) => ({ ...prev, ...updates }));
  };

  return (
    <div className="space-y-6">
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
        <TabsList className="grid w-full grid-cols-7">
          <TabsTrigger value="deducciones">Deducciones</TabsTrigger>
          <TabsTrigger value="iva">IVA e Intereses</TabsTrigger>
          <TabsTrigger value="numeradores">Numeradores</TabsTrigger>
          <TabsTrigger value="backup">Backup</TabsTrigger>
          <TabsTrigger value="permisos" disabled={!isAdmin}>
            Permisos
          </TabsTrigger>
          <TabsTrigger value="contratos">Contratos</TabsTrigger>
          <TabsTrigger value="paises">Países</TabsTrigger>
        </TabsList>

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

        {/* IVA e Intereses */}
        <TabsContent value="iva">
          <IVAInteresesTab
            config={{
              iva_cuotas: config.iva_cuotas,
              iva_intereses: config.iva_intereses,
              aplicar_desde: config.aplicar_desde,
              mantener_config_antigua: config.mantener_config_antigua,
            }}
            onConfigChange={handleConfigChange}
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
              ultimo_backup: config.ultimo_backup,
            }}
            onConfigChange={handleConfigChange}
            onEjecutarBackup={ejecutarBackup}
            saving={saving}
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
          <Button onClick={saveConfig} disabled={!isAdmin || saving}>
            <Save className="mr-2 h-4 w-4" />
            Guardar Configuración
          </Button>
        </div>
      )}
    </div>
  );
}
