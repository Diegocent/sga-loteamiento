# Scripts de Instalación Manual de Base de Datos

Si prefieres instalar la base de datos manualmente en lugar de que se ejecute automáticamente, puedes usar estos scripts.

## Scripts Disponibles

### 1. Script .bat (Doble clic para ejecutar)

**Archivo:** `instalar_base_datos.bat`

**Uso:**
- Haz doble clic en el archivo `instalar_base_datos.bat`
- O ejecuta desde la línea de comandos:
  ```cmd
  cd backend
  instalar_base_datos.bat
  ```

**Características:**
- ✅ Detecta Python automáticamente en múltiples ubicaciones
- ✅ Verifica e instala dependencias si es necesario
- ✅ Ejecuta la instalación de la base de datos
- ✅ Muestra mensajes claros de progreso

### 2. Script PowerShell (Más robusto)

**Archivo:** `instalar_base_datos.ps1`

**Uso:**
```powershell
cd backend
powershell -ExecutionPolicy Bypass -File instalar_base_datos.ps1
```

**Características:**
- ✅ Búsqueda más exhaustiva de Python
- ✅ Mejor manejo de errores
- ✅ Colores en la salida para mejor legibilidad
- ✅ Compatible con Windows 10/11

## ¿Qué hace el script?

1. **Busca Python** en:
   - PATH del sistema
   - Ubicaciones comunes (C:\PythonXX, AppData, Program Files)
   - Búsqueda recursiva si es necesario

2. **Verifica dependencias:**
   - Comprueba si Flask y otras dependencias están instaladas
   - Si no están, las instala automáticamente desde `requirements.txt`

3. **Ejecuta la instalación:**
   - Si `USE_POSTGRES=true` en `.env`: Instala PostgreSQL
   - Si no: Instala SQLite
   - Crea la base de datos si no existe
   - Crea todas las tablas
   - Crea el usuario admin (admin/admin123)

## Requisitos

- **Python 3.8 o superior** instalado en el sistema
- **pip** (gestor de paquetes de Python)
- **Conexión a Internet** (para instalar dependencias si es necesario)

## Configuración para PostgreSQL

Si quieres usar PostgreSQL, crea el archivo `backend/.env`:

```env
USE_POSTGRES=true
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=postgres
POSTGRES_PASSWORD=tu_contraseña
POSTGRES_DB=sga_loteamiento
```

## Solución de Problemas

### Error: "Python no encontrado"

**Solución:**
1. Instala Python desde: https://www.python.org/downloads/
2. Durante la instalación, marca **"Add Python to PATH"**
3. Reinicia la terminal/consola después de instalar

### Error: "No se pudieron instalar las dependencias"

**Solución:**
```cmd
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### Error: "PostgreSQL no está instalado"

**Solución:**
1. Instala PostgreSQL desde: https://www.postgresql.org/download/windows/
2. O usa SQLite (no requiere instalación adicional)

## Ejemplo de Salida Exitosa

```
============================================================
INSTALACION DE BASE DE DATOS - SGA LOTEAMIENTO
============================================================

[OK] Python encontrado en PATH
[OK] Dependencias encontradas

============================================================
Ejecutando instalacion de base de datos...
============================================================

============================================================
INSTALACIÓN DE BASE DE DATOS - SGA LOTEAMIENTO
============================================================

Verificando PostgreSQL...
✓ PostgreSQL encontrado: PostgreSQL 15.4
✓ Servicio de PostgreSQL está corriendo

Configurando base de datos...
✓ Base de datos 'sga_loteamiento' creada exitosamente
✓ Todas las tablas creadas exitosamente
✓ Usuario 'admin' creado exitosamente

============================================================
[OK] Instalacion completada exitosamente
============================================================

Credenciales de acceso:
  Usuario: admin
  Contrasena: admin123

IMPORTANTE: Cambia la contrasena despues del primer inicio de sesion
============================================================
```

## Notas

- Los scripts son **independientes** y no requieren configuración adicional
- Puedes ejecutarlos **múltiples veces** de forma segura (no sobrescribe datos existentes)
- El usuario admin solo se crea si **no existe** (no sobrescribe usuarios existentes)

