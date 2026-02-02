// Componente para ver los logs de reportes (útil para debugging en Tauri)
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { logger } from "@/lib/logger";

export function LogViewer() {
  const [logs, setLogs] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const loadLogs = () => {
      const next = logger.getLogs();
      setLogs(prev => {
        if (prev.length !== next.length || (prev[prev.length - 1]?.timestamp !== next[next.length - 1]?.timestamp)) {
          return next;
        }
        return prev;
      });
    };
    loadLogs();
    // Actualizar cada 5 segundos cuando está abierto para no provocar parpadeos
    const interval = setInterval(loadLogs, 5000);
    return () => clearInterval(interval);
  }, [isOpen]);

  const clearLogs = () => {
    logger.clearLogs();
    setLogs([]);
  };

  const exportLogs = () => {
    const logsText = logger.exportLogs();
    const blob = new Blob([logsText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sga-reportes-logs-${new Date().toISOString()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!isOpen) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 z-50"
      >
        Ver Logs ({logs.length})
      </Button>
    );
  }

  return (
    <Card className="fixed bottom-4 right-4 w-96 max-h-96 z-50 shadow-lg">
      <CardHeader className="pb-2">
        <div className="flex justify-between items-center">
          <CardTitle className="text-sm">Logs de Reportes</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportLogs}>
              Exportar
            </Button>
            <Button variant="outline" size="sm" onClick={clearLogs}>
              Limpiar
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
              ✕
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="overflow-y-auto max-h-64">
        <div className="space-y-1 text-xs font-mono">
          {logs.slice(-50).reverse().map((log, idx) => (
            <div
              key={idx}
              className={`p-1 rounded ${
                log.level === 'error' ? 'bg-red-50 text-red-800' :
                log.level === 'warn' ? 'bg-yellow-50 text-yellow-800' :
                log.level === 'debug' ? 'bg-gray-50 text-gray-600' :
                'bg-blue-50 text-blue-800'
              }`}
            >
              <div className="font-semibold">
                [{log.level.toUpperCase()}] {new Date(log.timestamp).toLocaleTimeString()}
              </div>
              <div>{log.message}</div>
              {log.data && (
                <pre className="text-xs mt-1 overflow-x-auto">
                  {log.data}
                </pre>
              )}
            </div>
          ))}
          {logs.length === 0 && (
            <div className="text-gray-500 text-center py-4">No hay logs disponibles</div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}






