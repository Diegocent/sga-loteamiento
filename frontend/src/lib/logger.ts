// Sistema de logging para debugging en Tauri y Web
// Los logs se guardan en archivos en la misma ubicación que los logs del backend
// En producción la consola no se usa para no interferir con la interfaz

const LOG_PREFIX = '[SGA-REPORTES]';
const MAX_LOGS = 100; // Máximo de logs a mantener en memoria
const LOG_FILE_NAME = 'reportes'; // Nombre base del archivo (se agregará la fecha)
// No escribir a consola para no interferir con la interfaz (ni en dev ni en prod)
const DEBUG_LOGGER = false;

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
  private initPromise: Promise<void> | null = null;

  constructor() {
    const w = typeof window !== "undefined" ? (window as unknown as {
      __TAURI__?: unknown;
      __TAURI_INTERNALS__?: unknown;
    }) : null;
    this.isTauri = !!(w?.__TAURI_INTERNALS__ || w?.__TAURI__);
    if (this.isTauri) {
      this.initializeTauriLogging().catch(() => {});
    }
  }

  /**
   * Memoiza la promesa de inicialización: evita que llamadas concurrentes
   * (o la recursión writeToFile -> initializeTauriLogging) vuelvan a
   * resolver el directorio de logs y disparen un loop de invokes IPC.
   */
  private initializeTauriLogging(): Promise<void> {
    if (this.initialized) return Promise.resolve();
    if (!this.initPromise) {
      this.initPromise = this.doInitializeTauriLogging();
    }
    return this.initPromise;
  }

  private async doInitializeTauriLogging() {
    try {
      const path = await import('@tauri-apps/api/path');
      let logsDir: string;

      try {
        const resourceDir = await path.resourceDir();
        logsDir = await path.join(resourceDir, 'logs');
      } catch {
        try {
          const appDir = await path.appDir();
          logsDir = await path.join(appDir, 'logs');
        } catch {
          logsDir = './logs';
        }
      }

      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('plugin:fs|create_dir', { path: logsDir, recursive: true });
      } catch {
        // Directorio ya existe o error, continuar
      }

      const today = new Date();
      const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
      this.logFilePath = await path.join(logsDir, `${LOG_FILE_NAME}_${dateStr}.log`);
      // Marcar inicializado ANTES de escribir: writeToFile() también llama a
      // initializeTauriLogging() cuando !this.initialized, y si se marca
      // después se genera una recursión infinita (loop de invokes IPC).
      this.initialized = true;
      const initMessage = `\n=== Inicio de sesión: ${new Date().toISOString()} ===\n`;
      await this.writeToFile(initMessage);
    } catch {
      const today = new Date();
      const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
      this.logFilePath = `./logs/${LOG_FILE_NAME}_${dateStr}.log`;
      this.initialized = true;
    }
  }

  private async writeToFile(content: string) {
    if (!this.isTauri || !this.logFilePath) return;
    if (!this.initialized) await this.initializeTauriLogging();

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      this.writeQueue.push(content);
      if (this.isWriting) return;

      this.isWriting = true;
      while (this.writeQueue.length > 0) {
        const contentToWrite = this.writeQueue.shift();
        if (contentToWrite) {
          try {
            let existingContent = '';
            try {
              existingContent = await invoke('plugin:fs|read_text_file', { path: this.logFilePath }) as string;
            } catch {
              // Archivo no existe
            }
            await invoke('plugin:fs|write_text_file', {
              path: this.logFilePath,
              contents: existingContent + contentToWrite
            });
          } catch {
            // Error escribiendo, omitir sin consola
          }
        }
      }
    } finally {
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

    // Solo escribir a consola en desarrollo para no interferir con la interfaz
    if (DEBUG_LOGGER) {
      const consoleMessage = `${LOG_PREFIX} [${level.toUpperCase()}] ${message}`;
      const consoleMethod = level === 'error' ? console.error : level === 'warn' ? console.warn : level === 'debug' ? console.debug : console.log;
      if (data) consoleMethod(consoleMessage, data);
      else consoleMethod(consoleMessage);
    }
  }

  info(message: string, data?: any) {
    this.log('info', message, data).catch(() => {});
  }

  warn(message: string, data?: any) {
    this.log('warn', message, data).catch(() => {});
  }

  error(message: string, data?: any) {
    this.log('error', message, data).catch(() => {});
  }

  debug(message: string, data?: any) {
    this.log('debug', message, data).catch(() => {});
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
