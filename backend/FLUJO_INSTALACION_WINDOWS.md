# Flujo de Instalación Automática en Windows

## ¿Qué sucede al instalar la aplicación?

Cuando instalas la aplicación en Windows, el sistema **automáticamente** intenta configurar la base de datos. El proceso es el siguiente:

## Flujo Automático

### 1. Primera Ejecución de la Aplicación

Al iniciar la aplicación por primera vez, el sistema:

1. **Verifica si la base de datos está configurada**
   - Intenta conectar a la base de datos
   - Verifica si existen tablas y usuarios

2. **Si NO está configurada, ejecuta automáticamente:**
   - ✅ Crea la base de datos si no existe
   - ✅ Crea todas las tablas según los modelos
   - ✅ Inserta el usuario administrador (`admin` / `admin123`)

### 2. Para SQLite (Por Defecto)

Si **NO** configuraste PostgreSQL, usa SQLite automáticamente:

```
✓ Base de datos SQLite creada automáticamente
✓ Tablas creadas automáticamente
✓ Usuario 'admin' creado (contraseña: admin123)
```

**Ubicación:** `%APPDATA%\com.serinmsa.loteamiento\resources\db.sqlite`

### 3. Para PostgreSQL (Opcional)

Si configuraste PostgreSQL (variable `USE_POSTGRES=true`):

#### Paso 1: Verificación
```
✓ PostgreSQL encontrado: PostgreSQL 15.x
✓ Servicio de PostgreSQL está corriendo
```

#### Paso 2: Creación de Base de Datos
```
Conectando a PostgreSQL para crear la base de datos 'sga_loteamiento'...
Verificando si la base de datos 'sga_loteamiento' existe...
✓ La base de datos 'sga_loteamiento' no existe
Creando base de datos 'sga_loteamiento'...
✓ Base de datos 'sga_loteamiento' creada exitosamente
```

#### Paso 3: Creación de Tablas
```
Creando tablas...
✓ Todas las tablas creadas exitosamente
```

#### Paso 4: Usuario Administrador
```
Creando usuario administrador...
✓ Usuario 'admin' creado exitosamente
  Usuario: admin
  Contraseña: admin123
  ⚠ IMPORTANTE: Cambia la contraseña después del primer inicio de sesión
```

## Configuración Requerida para PostgreSQL

Para usar PostgreSQL, crea el archivo `backend/.env`:

```env
USE_POSTGRES=true
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=postgres
POSTGRES_PASSWORD=tu_contraseña_de_postgres
POSTGRES_DB=sga_loteamiento
```

## Instalación de PostgreSQL en Windows

Si PostgreSQL no está instalado, el sistema te guiará:

### Opción 1: Instalación Automática (Recomendada)

```powershell
# Como Administrador
powershell -ExecutionPolicy Bypass -File backend\install_postgresql_windows.ps1
```

### Opción 2: Con winget (Windows 10/11)

```powershell
winget install PostgreSQL.PostgreSQL
```

### Opción 3: Descarga Manual

1. Descargar desde: https://www.postgresql.org/download/windows/
2. Ejecutar el instalador
3. **IMPORTANTE:** Anotar la contraseña del usuario `postgres` durante la instalación
4. Configurar las variables de entorno en `backend/.env`

## Verificación del Servicio de PostgreSQL

Si el servicio no está corriendo:

1. Presionar `Win + R`
2. Escribir `services.msc`
3. Buscar servicios que contengan "PostgreSQL"
4. Clic derecho > Iniciar

## Resumen

✅ **SÍ, la base de datos se crea automáticamente** si no existe

✅ **SÍ, todas las tablas se crean automáticamente** según los modelos

✅ **SÍ, el usuario admin se crea automáticamente** si no existe

✅ **Funciona en Windows** con detección automática del servicio

✅ **No requiere intervención manual** si PostgreSQL está instalado y corriendo

## Ejemplo de Salida Completa

```
============================================================
INSTALACIÓN DE BASE DE DATOS - SGA LOTEAMIENTO
============================================================

Verificando PostgreSQL...
✓ PostgreSQL encontrado: PostgreSQL 15.4
✓ Servicio de PostgreSQL está corriendo

Configuración de conexión:
  Host: localhost
  Puerto: 5432
  Usuario: postgres
  Base de datos: sga_loteamiento

Conectando a PostgreSQL para crear la base de datos 'sga_loteamiento'...
Verificando si la base de datos 'sga_loteamiento' existe...
✓ La base de datos 'sga_loteamiento' no existe
Creando base de datos 'sga_loteamiento'...
✓ Base de datos 'sga_loteamiento' creada exitosamente

Creando tablas...
✓ Todas las tablas creadas exitosamente

Creando usuario administrador...
✓ Usuario 'admin' creado exitosamente
  Usuario: admin
  Contraseña: admin123
  ⚠ IMPORTANTE: Cambia la contraseña después del primer inicio de sesión

============================================================
✓ Instalación completada exitosamente (PostgreSQL)
============================================================
```

