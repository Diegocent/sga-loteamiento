// Sistema de logging para debugging en Tauri y Web
// Los logs se guardan en archivos en la misma ubicación que los logs del backend

const LOG_PREFIX = '[SGA-REPORTES]';
const MAX_LOGS = 100; // Máximo de logs a mantener en memoria
const LOG_FILE_NAME = 'reportes'; // Nombre base del archivo (se agregará la fecha)

interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  data?: any;
}

class Logger {
  private logs: LogEntry[] = [];
  private isTauri: boolean = false;
  private logFilePath: string | null = null;
  private writeQueue: string[] = [];
  private isWriting: boolean = false;
  private initialized: boolean = false;

  constructor() {
    // Detectar si estamos en Tauri
    this.isTauri = typeof window !== 'undefined' && !!(window as any).__TAURI__;
    
    console.log('[LOGGER] Inicializando logger...', { isTauri: this.isTauri });
    
    if (this.isTauri) {
      console.log('[LOGGER] Entorno Tauri detectado, inicializando logging...');
      this.initializeTauriLogging().catch(err => {
        console.error('[LOGGER] Error al inicializar logging en Tauri:', err);
      });
    } else {
      console.log('[LOGGER] Entorno Web detectado, solo logs en consola');
    }
  }

  private async initializeTauriLogging() {
    if (this.initialized) {
      console.log('[LOGGER] Ya está inicializado');
      return;
    }
    
    console.log('[LOGGER] Iniciando inicialización de logging en Tauri...');
    
    try {
      // Importar APIs de Tauri dinámicamente
      console.log('[LOGGER] Importando APIs de Tauri...');
      const path = await import('@tauri-apps/api/path');
      console.log('[LOGGER] APIs de path importadas correctamente');
      
      // Obtener la misma ubicación que usa el backend para sus logs
      // El backend usa: TAURI_APP_RESOURCE_DIR/logs/backend_YYYYMMDD.log
      let logsDir: string;
      
      try {
        // Intentar obtener resourceDir (donde el backend guarda sus logs)
        console.log('[LOGGER] Obteniendo resourceDir...');
        const resourceDir = await path.resourceDir();
        console.log('[LOGGER] resourceDir obtenido:', resourceDir);
        logsDir = await path.join(resourceDir, 'logs');
        console.log('[LOGGER] logsDir configurado:', logsDir);
      } catch (e) {
        console.warn('[LOGGER] Error obteniendo resourceDir, usando fallback:', e);
        // Si resourceDir falla, usar appDir como fallback
        try {
          const appDir = await path.appDir();
          console.log('[LOGGER] appDir obtenido:', appDir);
          logsDir = await path.join(appDir, 'logs');
          console.log('[LOGGER] logsDir configurado (fallback):', logsDir);
        } catch (e2) {
          console.error('[LOGGER] Error obteniendo appDir:', e2);
          // Si todo falla, usar el directorio actual del ejecutable
          logsDir = './logs';
          console.log('[LOGGER] Usando logsDir por defecto:', logsDir);
        }
      }
      
      // Crear directorio logs si no existe usando invoke
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        console.log('[LOGGER] Intentando crear directorio logs:', logsDir);
        try {
          await invoke('plugin:fs|create_dir', { 
            path: logsDir, 
            recursive: true 
          });
          console.log('[LOGGER] Directorio logs creado exitosamente');
        } catch (e: any) {
          // El directorio ya existe o hay un error, continuar
          console.warn('[LOGGER] No se pudo crear directorio logs (puede que ya exista):', e?.message || e);
        }
      } catch (e: any) {
        // Si invoke falla, continuar de todas formas
        console.error('[LOGGER] Error al importar invoke o crear directorio:', e?.message || e);
      }
      
      // Generar nombre de archivo con fecha (igual que el backend: reportes_YYYYMMDD.log)
      const today = new Date();
      const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
      const filename = `${LOG_FILE_NAME}_${dateStr}.log`;
      console.log('[LOGGER] Nombre de archivo generado:', filename);
      
      // Ruta completa del archivo de log
      this.logFilePath = await path.join(logsDir, filename);
      console.log('[LOGGER] Ruta completa del archivo de log:', this.logFilePath);
      
      // Escribir mensaje inicial
      const initMessage = `\n=== Inicio de sesión: ${new Date().toISOString()} ===\n`;
      console.log('[LOGGER] Escribiendo mensaje inicial...');
      await this.writeToFile(initMessage);
      console.log('[LOGGER] Mensaje inicial escrito');
      
      this.initialized = true;
      console.log(`[LOGGER] ✓ Logger inicializado correctamente. Logs se guardarán en: ${this.logFilePath}`);
      
      // Hacer un log de prueba
      this.info('Logger inicializado correctamente', { logFilePath: this.logFilePath });
    } catch (error: any) {
      console.error('[LOGGER] ✗ Error inicializando logging en Tauri:', error);
      console.error('[LOGGER] Stack:', error?.stack);
      // Fallback: intentar usar ruta relativa
      const today = new Date();
      const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
      this.logFilePath = `./logs/${LOG_FILE_NAME}_${dateStr}.log`;
      console.log('[LOGGER] Usando ruta de fallback:', this.logFilePath);
    }
  }

  private async writeToFile(content: string) {
    if (!this.isTauri) {
      console.log('[LOGGER] No es Tauri, no se escribe archivo');
      return;
    }
    
    if (!this.logFilePath) {
      console.warn('[LOGGER] No hay ruta de archivo configurada');
      return;
    }

    // Si aún no está inicializado, esperar
    if (!this.initialized) {
      console.log('[LOGGER] Logger no inicializado, inicializando...');
      await this.initializeTauriLogging();
    }

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      
      // Agregar a la cola
      this.writeQueue.push(content);
      
      // Si ya hay una escritura en progreso, esperar
      if (this.isWriting) {
        console.log('[LOGGER] Ya hay una escritura en progreso, agregado a cola');
        return;
      }
      
      this.isWriting = true;
      console.log('[LOGGER] Iniciando escritura de log...', { queueLength: this.writeQueue.length });
      
      // Procesar la cola
      while (this.writeQueue.length > 0) {
        const contentToWrite = this.writeQueue.shift();
        if (contentToWrite) {
          try {
            // Leer contenido existente
            let existingContent = '';
            try {
              existingContent = await invoke('plugin:fs|read_text_file', { 
                path: this.logFilePath 
              }) as string;
              console.log('[LOGGER] Contenido existente leído, tamaño:', existingContent.length);
            } catch (e: any) {
              // Archivo no existe, crear nuevo
              console.log('[LOGGER] Archivo no existe, se creará nuevo:', e?.message || e);
            }
            
            // Agregar nuevo contenido
            const newContent = existingContent + contentToWrite;
            console.log('[LOGGER] Escribiendo contenido, tamaño total:', newContent.length);
            
            // Escribir archivo usando invoke con el plugin fs
            await invoke('plugin:fs|write_text_file', { 
              path: this.logFilePath, 
              contents: newContent 
            });
            console.log('[LOGGER] ✓ Contenido escrito exitosamente');
          } catch (error: any) {
            console.error('[LOGGER] ✗ Error escribiendo archivo:', error);
            console.error('[LOGGER] Error details:', {
              message: error?.message,
              stack: error?.stack,
              path: this.logFilePath
            });
            // Si falla, al menos mostrar en consola
            console.log('[LOGGER] Contenido que no se pudo escribir:', contentToWrite.substring(0, 200));
          }
        }
      }
      
      this.isWriting = false;
      console.log('[LOGGER] Escritura completada');
    } catch (error: any) {
      console.error('[LOGGER] ✗ Error en writeToFile:', error);
      console.error('[LOGGER] Error details:', {
        message: error?.message,
        stack: error?.stack
      });
      this.isWriting = false;
    }
  }

  private saveLogs() {
    // En memoria para el LogViewer (solo mantener en memoria, no en localStorage)
    try {
      // Mantener solo los últimos MAX_LOGS
      if (this.logs.length > MAX_LOGS) {
        this.logs = this.logs.slice(-MAX_LOGS);
      }
    } catch (e) {
      // Ignorar errores
    }
  }

  private async log(level: LogEntry['level'], message: string, data?: any) {
    const timestamp = new Date().toISOString();
    const entry: LogEntry = {
      timestamp,
      level,
      message,
      data: data ? JSON.stringify(data, null, 2) : undefined
    };

    this.logs.push(entry);
    this.saveLogs();

    // Formatear línea para archivo (formato similar al backend)
    const dataStr = data ? `\n${JSON.stringify(data, null, 2)}` : '';
    const logLine = `${timestamp} - [${level.toUpperCase()}] - ${message}${dataStr}\n`;
    
    // Escribir a archivo si estamos en Tauri
    if (this.isTauri) {
      await this.writeToFile(logLine);
    }

    // También mostrar en consola
    const consoleMessage = `${LOG_PREFIX} [${level.toUpperCase()}] ${message}`;
    const consoleMethod = level === 'error' ? console.error : 
                         level === 'warn' ? console.warn : 
                         level === 'debug' ? console.debug : 
                         console.log;

    if (data) {
      consoleMethod(consoleMessage, data);
    } else {
      consoleMethod(consoleMessage);
    }
  }

  info(message: string, data?: any) {
    this.log('info', message, data).catch(err => console.error('[LOGGER] Error en info:', err));
  }

  warn(message: string, data?: any) {
    this.log('warn', message, data).catch(err => console.error('[LOGGER] Error en warn:', err));
  }

  error(message: string, data?: any) {
    this.log('error', message, data).catch(err => console.error('[LOGGER] Error en error:', err));
  }

  debug(message: string, data?: any) {
    this.log('debug', message, data).catch(err => console.error('[LOGGER] Error en debug:', err));
  }

  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  clearLogs() {
    this.logs = [];
    this.saveLogs();
  }

  exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }

  async getLogFilePath(): Promise<string | null> {
    if (!this.isTauri) {
      return null;
    }
    return this.logFilePath;
  }
}

export const logger = new Logger();
