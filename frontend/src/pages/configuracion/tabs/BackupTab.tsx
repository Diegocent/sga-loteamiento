"use client";

import { useState } from "react";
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
import { Database } from "lucide-react";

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
  saving: boolean;
}

export function BackupTab({ config, onConfigChange, onEjecutarBackup, saving }: BackupTabProps) {
  const [backupEnNube, setBackupEnNube] = useState(config.backup_en_nube || false);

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
        <div>
          <Button onClick={() => onEjecutarBackup(backupEnNube)} disabled={saving}>
            <Database className="mr-2 h-4 w-4" />
            {saving ? 'Ejecutando Backup...' : 'Ejecutar Backup Manual'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

