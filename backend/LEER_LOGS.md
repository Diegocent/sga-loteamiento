# 📝 Cómo Ver los Logs del Backend

## Ubicación de los Logs

Los logs del backend se guardan automáticamente en archivos de texto. La ubicación depende de si estás en desarrollo o en producción (aplicación instalada).

### Archivos de Log Disponibles

1. **`backend_YYYYMMDD.log`** - Log principal del backend (creado por Python)
2. **`backend_startup.log`** - Log de inicio del backend (creado por Tauri)
3. **`backend_stdout.log`** - Salida estándar del proceso backend
4. **`backend_stderr.log`** - Errores del proceso backend
5. **`tauri_startup.log`** - Log de inicio de Tauri

### En Desarrollo
```
backend/logs/backend_YYYYMMDD.log
```
Ejemplo: `backend/logs/backend_20241205.log`

### En Producción (Aplicación Instalada)

**Windows:**
```
%APPDATA%\com.serinmsa.loteamiento\resources\logs\backend_YYYYMMDD.log
```

O en la carpeta de instalación:
```
[Carpeta de Instalación]\resources\logs\backend_YYYYMMDD.log
```

**Archivos adicionales en la carpeta `resources\`:**
- `backend_startup.log` - Información de inicio del backend
- `backend_stdout.log` - Salida estándar del backend
- `backend_stderr.log` - Errores del backend
- `tauri_startup.log` - Log de inicio de Tauri

**Ubicaciones comunes en Windows:**
- `C:\Users\[TuUsuario]\AppData\Roaming\com.serinmsa.loteamiento\resources\logs\`
- `C:\Program Files\Sistema de Gestión de Loteamiento\resources\logs\`
- `C:\Program Files (x86)\Sistema de Gestión de Loteamiento\resources\logs\`

## Cómo Encontrar los Logs

### Método 1: Desde el Explorador de Windows

1. Presiona `Win + R`
2. Escribe: `%APPDATA%\com.serinmsa.loteamiento\resources\logs`
3. Presiona Enter
4. Abre el archivo más reciente (fecha de hoy)

### Método 2: Buscar el Archivo

1. Abre el Explorador de Archivos
2. Busca: `backend_` seguido de la fecha de hoy (formato: YYYYMMDD)
3. El archivo estará en una carpeta llamada `logs`

### Método 3: Desde la Aplicación

Al iniciar la aplicación, en la consola del backend verás un mensaje como:
```
📝 Logs guardados en: C:\Users\...\logs\backend_20241205.log
```

## Contenido de los Logs

Los logs incluyen:

- ✅ Inicialización de la base de datos
- ✅ Creación de tablas
- ✅ Creación del usuario admin
- ✅ Errores y advertencias
- ✅ Intentos de login
- ✅ Operaciones del sistema

## Formato de los Logs

```
2024-12-05 14:30:15 - [INFO] - [INIT] Verificando configuración de base de datos...
2024-12-05 14:30:15 - [INFO] - [INIT] DATABASE_URL: sqlite:///...
2024-12-05 14:30:16 - [INFO] - [INIT] ✓ Conexión a la base de datos exitosa
2024-12-05 14:30:16 - [INFO] - [INIT] ✓ Usuario 'admin' encontrado (ID: 1, Activo: True)
```

## Solución de Problemas

### Si no encuentras los logs:

1. **Verifica que la aplicación se haya ejecutado al menos una vez**
   - Los logs se crean cuando el backend inicia

2. **Busca en todas las ubicaciones posibles:**
   ```powershell
   # En PowerShell, busca el archivo:
   Get-ChildItem -Path $env:APPDATA -Recurse -Filter "backend_*.log" -ErrorAction SilentlyContinue
   ```

3. **Verifica permisos:**
   - Asegúrate de tener permisos de lectura en la carpeta

### Si los logs están vacíos:

- El backend podría no estar iniciando correctamente
- Verifica que Python esté instalado
- Revisa los errores del sistema

## Ver Logs en Tiempo Real

Si quieres ver los logs mientras la aplicación está corriendo:

1. Abre el archivo de log con un editor de texto (Notepad++, VS Code, etc.)
2. El editor se actualizará automáticamente cuando se escriban nuevos logs
3. O usa PowerShell:
   ```powershell
   Get-Content "ruta\al\archivo.log" -Wait -Tail 50
   ```

## Importante

- Los logs se rotan diariamente (un archivo por día)
- Los logs antiguos se mantienen para referencia
- Los logs pueden crecer, considera limpiarlos periódicamente

