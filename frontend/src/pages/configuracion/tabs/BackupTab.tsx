"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Database, Upload, Clock, CheckCircle2, XCircle, AlertCircle, RefreshCw } from "lucide-react";
import { apiService } from "@/services/api";

interface BackupTabProps {
  config: {
    backup_automatico: string;
    hora_backup: string;
    ubicacion_backup: string;
    comprimir_backup: boolean;
    backup_en_nube: boolean;
    ultimo_backup: string;
  };
  onConfigChange: (updates: Partial<BackupTabProps["config"]>) => void;
  onEjecutarBackup: (backupEnNube: boolean) => void;
  onRestaurarBackup: (archivo: File) => void;
  saving: boolean;
  showNotification?: (type: "success" | "error", message?: string, title?: string) => void;
}

interface EstadoTarea {
  existe: boolean;
  nombre?: string;
  estado?: string;
  proxima_ejecucion?: string;
  ultima_ejecucion?: string;
  resultado_ultimo?: string;
  mensaje?: string;
  error?: string;
}

export function BackupTab({ config, onConfigChange, onEjecutarBackup, onRestaurarBackup, saving, showNotification }: BackupTabProps) {
  const [backupEnNube, setBackupEnNube] = useState(config.backup_en_nube || false);
  const [estadoTarea, setEstadoTarea] = useState<EstadoTarea | null>(null);
  const [cargandoEstado, setCargandoEstado] = useState(false);
  const [editandoTarea, setEditandoTarea] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Cargar estado de la tarea al montar
  useEffect(() => {
    cargarEstadoTarea();
  }, []);

  const cargarEstadoTarea = async () => {
    try {
      setCargandoEstado(true);
      const estado = await apiService.getEstadoTareaBackup();
      setEstadoTarea(estado);
    } catch (error) {
      setEstadoTarea({ existe: false, error: 'Error al obtener estado' });
    } finally {
      setCargandoEstado(false);
    }
  };

  const mostrarInstruccionesTarea = () => {
    showNotification?.(
      "success", 
      "Para crear la tarea programada, ejecute el archivo 'crear_tarea_backup.bat' como Administrador desde la carpeta de instalación.", 
      "Instrucciones"
    );
  };

  const editarHorarioTarea = async () => {
    try {
      setEditandoTarea(true);
      const resultado = await apiService.editarTareaBackup(config.hora_backup, config.backup_automatico);
      
      if (resultado?.error) {
        showNotification?.("error", resultado.error, "Error al actualizar");
      } else {
        showNotification?.("success", resultado.mensaje || "Horario actualizado correctamente", "Tarea Actualizada");
        await cargarEstadoTarea();
      }
    } catch (error: any) {
      const mensaje =
        error?.message ??
        error?.toString?.() ??
        (typeof error === "string" ? error : JSON.stringify(error)) ??
        "Error desconocido";
      if (mensaje.includes("no existe")) {
        showNotification?.("error", "La tarea no existe. Primero créela con el archivo .bat", "Error");
      } else {
        showNotification?.("error", mensaje, "Error al actualizar horario");
      }
    } finally {
      setEditandoTarea(false);
    }
  };

  const handleRestoreClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    if (archivo) {
      onRestaurarBackup(archivo);
      // Limpiar el input para permitir seleccionar el mismo archivo de nuevo
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Configuración de Backup</CardTitle>
        <CardDescription>Gestión de respaldos automáticos</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="backupAutomatico">Frecuencia de Backup</Label>
            <Select
              value={config.backup_automatico}
              onValueChange={(value) => onConfigChange({ backup_automatico: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="diario">Diario</SelectItem>
                <SelectItem value="semanal">Semanal</SelectItem>
                <SelectItem value="mensual">Mensual</SelectItem>
                <SelectItem value="manual">Manual</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="horaBackup">Hora de Backup</Label>
            <Input
              id="horaBackup"
              type="time"
              value={config.hora_backup}
              onChange={(e) => onConfigChange({ hora_backup: e.target.value })}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="ubicacionBackup">Ubicación de Backup</Label>
          <Input
            id="ubicacionBackup"
            value={config.ubicacion_backup}
            onChange={(e) => onConfigChange({ ubicacion_backup: e.target.value })}
            placeholder="Dejar vacío para usar carpeta de instalación"
          />
          <p className="text-xs text-muted-foreground">
            Si se deja vacío, se usará la carpeta de instalación de la aplicación
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="comprimirBackup"
            checked={config.comprimir_backup}
            onCheckedChange={(checked) => onConfigChange({ comprimir_backup: checked === true })}
          />
          <Label htmlFor="comprimirBackup" className="cursor-pointer">
            Comprimir backup (siempre en formato ZIP)
          </Label>
        </div>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="backupEnNube"
            checked={backupEnNube}
            onCheckedChange={(checked) => {
              setBackupEnNube(checked === true);
              onConfigChange({ backup_en_nube: checked === true });
            }}
          />
          <Label htmlFor="backupEnNube" className="cursor-pointer">
            Backup en nube (NEON)
          </Label>
        </div>
        {config.ultimo_backup && (
          <div className="text-sm text-muted-foreground">
            Último backup: {new Date(config.ultimo_backup).toLocaleString()}
          </div>
        )}
        
        {/* Sección de acciones de backup manual */}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => onEjecutarBackup(backupEnNube)} disabled={saving}>
            <Database className="mr-2 h-4 w-4" />
            {saving ? 'Ejecutando Backup...' : 'Ejecutar Backup Manual'}
          </Button>
          <Button 
            onClick={handleRestoreClick} 
            disabled={saving}
            variant="outline"
          >
            <Upload className="mr-2 h-4 w-4" />
            Restaurar desde Backup
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
        </div>

        {/* Sección de Tarea Programada de Windows */}
        <div className="border-t pt-4 mt-4">
          <Label className="text-base font-semibold mb-3 block">Tarea Programada de Windows</Label>
          
          {/* Estado de la tarea */}
          <div className="bg-muted/50 p-3 rounded-lg mb-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Estado de la Tarea</span>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={cargarEstadoTarea}
                disabled={cargandoEstado}
              >
                <RefreshCw className={`h-4 w-4 ${cargandoEstado ? 'animate-spin' : ''}`} />
              </Button>
            </div>
            
            {cargandoEstado ? (
              <p className="text-sm text-muted-foreground">Verificando estado...</p>
            ) : estadoTarea ? (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {estadoTarea.existe ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                  ) : (
                    <XCircle className="h-4 w-4 text-yellow-600" />
                  )}
                  <span className="text-sm">
                    {estadoTarea.existe 
                      ? `Tarea activa: ${estadoTarea.estado || 'Listo'}` 
                      : 'No hay tarea programada'}
                  </span>
                </div>
                {estadoTarea.existe && estadoTarea.proxima_ejecucion && (
                  <p className="text-xs text-muted-foreground ml-6">
                    Próxima ejecución: {estadoTarea.proxima_ejecucion}
                  </p>
                )}
                {estadoTarea.existe && estadoTarea.ultima_ejecucion && (
                  <p className="text-xs text-muted-foreground ml-6">
                    Última ejecución: {estadoTarea.ultima_ejecucion}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No se pudo obtener el estado</p>
            )}
          </div>

          {/* Botones de acción */}
          <div className="flex flex-wrap gap-2">
            {estadoTarea?.existe ? (
              // Si la tarea existe, mostrar botón para editar horario
              <Button 
                onClick={editarHorarioTarea}
                disabled={editandoTarea || config.backup_automatico === 'manual'}
                variant="default"
              >
                <Clock className="mr-2 h-4 w-4" />
                {editandoTarea ? 'Actualizando...' : 'Actualizar Horario'}
              </Button>
            ) : (
              // Si no existe, mostrar instrucciones
              <Button 
                onClick={mostrarInstruccionesTarea}
                variant="outline"
              >
                <Clock className="mr-2 h-4 w-4" />
                Ver Instrucciones para Crear Tarea
              </Button>
            )}
          </div>
          
          {config.backup_automatico === 'manual' && estadoTarea?.existe && (
            <p className="text-xs text-muted-foreground mt-2">
              Cambie la frecuencia a "Diario", "Semanal" o "Mensual" para poder actualizar el horario
            </p>
          )}
          {estadoTarea?.existe && (
            <p className="text-xs text-muted-foreground mt-2">
              Si al actualizar horario aparece un error de permisos, cierre la aplicación y ejecútela como administrador (clic derecho en el icono → Ejecutar como administrador). Solo aplica a la versión instalada.
            </p>
          )}
        </div>

        {/* Nota informativa */}
        <div className="bg-blue-50 border border-blue-200 text-blue-800 p-3 rounded text-sm">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <div>
              <strong>Cómo crear el Backup Automático:</strong>
              <ol className="mt-1 list-decimal list-inside space-y-1">
                <li>Localice el archivo <code className="bg-blue-100 px-1 rounded">crear_tarea_backup.bat</code> en la carpeta de instalación</li>
                <li>Haga clic derecho y seleccione <strong>"Ejecutar como administrador"</strong></li>
                <li>Siga las instrucciones del asistente</li>
              </ol>
              <p className="mt-2 text-xs">
                La tarea se ejecutará automáticamente según la configuración, <strong>incluso si la aplicación no está abierta</strong>.
                El nombre de la tarea es: <code className="bg-blue-100 px-1 rounded">SGA-Loteamiento-Backup</code>
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

