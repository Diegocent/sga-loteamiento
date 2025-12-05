# Integración del Backend Flask en Tauri

## Resumen

La aplicación Tauri ahora incluye y ejecuta automáticamente el backend Flask cuando se inicia la aplicación. Esto significa que:

1. **El backend se inicia automáticamente** cuando se abre la aplicación Tauri
2. **El backend se detiene automáticamente** cuando se cierra la aplicación
3. **El backend está incluido en el instalador** como recurso de la aplicación
4. **La base de datos se guarda** en la carpeta de recursos de la aplicación (en producción)

## Requisitos

### Para Desarrollo:
- Python 3.8 o superior instalado
- Flask y dependencias instaladas (ver `backend/requirements.txt`)
- El backend debe estar en `../backend` relativo a `frontend/src-tauri`

### Para Producción:
- Python 3.8 o superior debe estar instalado en el sistema del usuario
- El backend se incluye en los recursos de la aplicación Tauri

## Cómo Funciona

### 1. Inicio Automático del Backend

Cuando la aplicación Tauri se inicia:

1. El código Rust en `src-tauri/src/main.rs` detecta el inicio de la aplicación
2. Crea un hilo separado que espera 1 segundo
3. Llama a `commands::start_backend()` que:
   - Detecta si está en modo desarrollo o producción
   - Busca el backend en la ubicación correcta
   - Verifica que Python esté instalado
   - Ejecuta `run_backend.py` (o `app.py` si no existe)
   - Configura las variables de entorno necesarias
   - Inicia Flask en `http://127.0.0.1:5000`

### 2. Detención Automática del Backend

Cuando la aplicación Tauri se cierra:

1. El evento `on_window_event` detecta el cierre de la ventana
2. Llama a `commands::stop_backend()` que:
   - Termina el proceso de Python/Flask
   - Limpia los recursos

### 3. Ubicación de la Base de Datos

- **Desarrollo:** `backend/db.sqlite` (en el directorio del proyecto)
- **Producción:** `{carpeta_recursos}/db.sqlite` (en los recursos de la aplicación)

## Archivos Modificados/Creados

### Nuevos Archivos:
- `backend/run_backend.py` - Script optimizado para ejecutar Flask desde Tauri
- `INTEGRACION_BACKEND_TAURI.md` - Esta documentación

### Archivos Modificados:
- `frontend/src-tauri/src/main.rs` - Inicia el backend automáticamente
- `frontend/src-tauri/src/commands.rs` - Lógica para iniciar/detener el backend
- `frontend/src-tauri/tauri.conf.json` - Incluye el backend en los recursos
- `backend/config.py` - Soporte para detectar modo Tauri y ajustar rutas

## Configuración

### Variables de Entorno Configuradas Automáticamente:

- `FLASK_ENV=production` - Modo producción
- `FLASK_DEBUG=0` - Sin debug
- `DATABASE_URL` - Ruta a la base de datos SQLite
- `TAURI_APP_RESOURCE_DIR` - Directorio de recursos de Tauri (solo en producción)

## Solución de Problemas

### Error: "Python no encontrado"
- **Solución:** Instala Python 3.8 o superior y asegúrate de que esté en el PATH

### Error: "No se encontró app.py"
- **Solución:** Verifica que el backend esté en la ubicación correcta:
  - Desarrollo: `../backend` relativo a `frontend/src-tauri`
  - Producción: Incluido en los recursos de la aplicación

### El backend no inicia
- Verifica los logs en la consola de Tauri (en desarrollo)
- Verifica que el puerto 5000 no esté en uso
- Verifica que todas las dependencias de Python estén instaladas

### La base de datos no se encuentra
- En desarrollo: Verifica que `backend/db.sqlite` exista o se cree automáticamente
- En producción: La base de datos se crea en la carpeta de recursos de la aplicación

## Comandos Disponibles desde el Frontend

El frontend puede llamar a estos comandos Tauri:

```typescript
import { invoke } from '@tauri-apps/api/tauri';

// Verificar estado del backend
const status = await invoke('get_backend_status');

// Iniciar backend manualmente (si no se inició automáticamente)
await invoke('start_backend');

// Detener backend manualmente
await invoke('stop_backend');
```

## Notas Importantes

1. **Python es Requerido:** El usuario final debe tener Python instalado. Considera usar PyInstaller o similar para crear un ejecutable del backend si no quieres depender de Python.

2. **Puerto 5000:** El backend siempre usa el puerto 5000. Si está ocupado, el backend fallará al iniciar.

3. **Primera Ejecución:** La primera vez que se ejecuta, Flask creará la base de datos y los usuarios por defecto automáticamente.

4. **Logs:** En desarrollo, los logs del backend aparecen en la consola de Tauri. En producción, considera redirigir los logs a un archivo.

## Mejoras Futuras

- [ ] Empaquetar Python con la aplicación usando PyInstaller
- [ ] Redirigir logs del backend a un archivo en producción
- [ ] Detectar automáticamente si el puerto 5000 está ocupado y usar otro
- [ ] Mostrar notificaciones al usuario sobre el estado del backend
- [ ] Permitir configurar el puerto del backend desde la interfaz

