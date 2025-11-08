# GUÍA DE INSTALACIÓN - BACKEND SERINMSA SGA

## Requisitos Previos

- Windows 7 o superior
- Python 3.6 o 3.7 (compatible con Windows 7)
- pip (incluido con Python)
- Acceso a terminal CMD

## Paso 1: Descargar Python

1. Acceder a https://www.python.org/downloads/windows/
2. Descargar **Python 3.7** (versión recomendada para Windows 7)
3. Ejecutar el instalador
4. **IMPORTANTE**: Marcar la opción "Add Python to PATH"
5. Hacer clic en "Install Now"

## Paso 2: Verificar Instalación

Abrir CMD como Administrador y ejecutar:

\`\`\`bash
python --version
pip --version
\`\`\`

Debe mostrar la versión instalada.

## Paso 3: Preparar Carpeta del Backend

1. Crear carpeta para el proyecto (ej: `C:\serinmsa-backend`)
2. Extraer los archivos del backend allí

## Paso 4: Crear Entorno Virtual

1. Abrir CMD
2. Navegar a la carpeta del proyecto:
   \`\`\`bash
   cd C:\serinmsa-backend
   \`\`\`

3. Crear entorno virtual:
   \`\`\`bash
   python -m venv venv
   \`\`\`

4. Activar entorno virtual:
   \`\`\`bash
   venv\Scripts\activate
   \`\`\`

   Verás que el prompt cambia a: \`(venv) C:\serinmsa-backend>\`

## Paso 5: Instalar Dependencias

Con el entorno virtual activado:

\`\`\`bash
pip install -r requirements.txt
\`\`\`

Esperar a que se completen todas las instalaciones (puede tardar 2-3 minutos).

## Paso 6: Configurar Variables de Entorno

1. Crear archivo \`.env\` en la carpeta del proyecto
2. Copiar contenido de \`.env.backend.example\`
3. Editar si es necesario (mantener valores por defecto para desarrollo)

## Paso 7: Ejecutar Backend

Con el entorno virtual activado:

\`\`\`bash
python app.py
\`\`\`

Deberías ver mensaje similar a:

\`\`\`
✓ Usuarios por defecto creados
Iniciando SERINMSA Backend...
Documentación API: http://localhost:5000/api/docs
Servidor: http://localhost:5000
 * Running on http://0.0.0.0:5000
\`\`\`

## Paso 8: Conectar Frontend

1. Abrir archivo \`.env\` del frontend
2. Asegurar que dice:
   \`\`\`
   VITE_API_URL=http://localhost:5000/api
   \`\`\`

3. Reiniciar servidor Vite del frontend

## Credenciales de Prueba

**Usuario Admin:**
- Usuario: \`admin\`
- Contraseña: \`admin123\`

**Usuario Operador:**
- Usuario: \`usuario\`
- Contraseña: \`usuario123\`

## Base de Datos

La base de datos SQLite se crea automáticamente en la primera ejecución como archivo \`db.sqlite\` en la carpeta del proyecto.

## Solución de Problemas

### "ModuleNotFoundError: No module named 'flask'"

**Causa:** El entorno virtual no está activado

**Solución:**
\`\`\`bash
venv\Scripts\activate
\`\`\`

### "Address already in use"

**Causa:** El puerto 5000 está en uso

**Solución:** Editar \`app.py\` última línea:
\`\`\`python
app.run(host='0.0.0.0', port=5001, debug=True)  # Cambiar 5001 por otro puerto
\`\`\`

### "Permission denied"

**Causa:** Permisos insuficientes

**Solución:** Ejecutar CMD como Administrador

### El frontend no se conecta al backend

**Verificar:**
1. Backend está ejecutándose: \`python app.py\`
2. URL en frontend es correcta: \`http://localhost:5000/api\`
3. CORS está habilitado (ya está en el código)
4. No hay firewall bloqueando puerto 5000

### Error en base de datos

**Solución:** Eliminar archivo \`db.sqlite\` y ejecutar nuevamente. Se recreará automáticamente.

## Estructura de Carpetas Esperada

\`\`\`
serinmsa-backend/
├── app.py
├── config.py
├── models.py
├── auth.py
├── requirements.txt
├── .env
├── db.sqlite (se crea automáticamente)
├── routes/
│   ├── auth.py
│   ├── catalogos.py
│   ├── ventas.py
│   ├── cobranzas.py
│   ├── reportes.py
│   └── cierre_caja.py
└── venv/
    └── (carpeta de entorno virtual)
\`\`\`

## Modo Producción (Opcional)

Para desplegar en producción, cambiar en \`.env\`:

\`\`\`
FLASK_ENV=production
FLASK_DEBUG=False
\`\`\`

Y usar servidor WSGI como Gunicorn:

\`\`\`bash
pip install gunicorn
gunicorn -w 4 app:app
\`\`\`

## Mantener Backend Ejecutándose

Si cierras la ventana CMD, el backend se detiene.

**Opciones para mantenerlo activo:**

### Opción 1: Crear script de ejecución automática

Crear archivo \`ejecutar_backend.bat\`:

\`\`\`batch
@echo off
cd /d C:\serinmsa-backend
venv\Scripts\activate.bat
python app.py
pause
\`\`\`

Hacer doble clic en el archivo para ejecutar.

### Opción 2: Usar gestor de procesos (producción)

Usar nssm (Non-Sucking Service Manager) para instalar como servicio de Windows.

## Documentación API Completa

Ver archivo BACKEND_README.md para documentación detallada de todos los endpoints.
