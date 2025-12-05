# Guía de Instalación de PostgreSQL para SGA Loteamiento

Este documento explica cómo instalar y configurar PostgreSQL para el sistema SGA Loteamiento.

## Opción 1: Instalación Automática (Recomendada)

### Windows

1. **Ejecutar el script de instalación:**
   ```powershell
   # Como Administrador
   powershell -ExecutionPolicy Bypass -File backend\install_postgresql_windows.ps1
   ```

2. **O usar winget (Windows 10/11):**
   ```powershell
   winget install PostgreSQL.PostgreSQL
   ```

3. **O usar Chocolatey:**
   ```powershell
   choco install postgresql
   ```

### Linux (Ubuntu/Debian)

```bash
sudo apt-get update
sudo apt-get install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### macOS

```bash
brew install postgresql
brew services start postgresql
```

## Opción 2: Instalación Manual

1. Descargar PostgreSQL desde: https://www.postgresql.org/download/
2. Instalar siguiendo el asistente
3. **IMPORTANTE:** Anotar la contraseña del usuario `postgres` durante la instalación

## Configuración de la Base de Datos

### Paso 1: Configurar Variables de Entorno

Crear o editar el archivo `.env` en la carpeta `backend/`:

```env
# Usar PostgreSQL en lugar de SQLite
USE_POSTGRES=true

# Configuración de PostgreSQL
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=postgres
POSTGRES_PASSWORD=tu_contraseña_aqui
POSTGRES_DB=sga_loteamiento
```

### Paso 2: Ejecutar Script de Instalación

```bash
# Desde la carpeta backend/
python install_db.py
```

Este script:
- ✅ Verifica que PostgreSQL esté instalado y corriendo
- ✅ Crea la base de datos `sga_loteamiento` si no existe
- ✅ Crea todas las tablas según los modelos
- ✅ Inserta el usuario administrador por defecto:
  - **Usuario:** `admin`
  - **Contraseña:** `admin123`

### Paso 3: Verificar Instalación

```bash
# Iniciar el backend
python run_backend.py
```

Si todo está correcto, deberías ver:
```
✓ Base de datos conectada
✓ Usuario 'admin' creado
Servidor: http://localhost:5000
```

## Solución de Problemas

### Error: "PostgreSQL no está instalado"

**Solución:** Instala PostgreSQL siguiendo las instrucciones de la Opción 1 o 2.

### Error: "El servicio de PostgreSQL no está corriendo"

**Windows:**
1. Abrir "Servicios" (Win + R, escribir `services.msc`)
2. Buscar "PostgreSQL"
3. Clic derecho > Iniciar

**Linux:**
```bash
sudo systemctl start postgresql
```

**macOS:**
```bash
brew services start postgresql
```

### Error: "Error al conectar a PostgreSQL"

**Verificar:**
1. Que el servicio esté corriendo
2. Que las credenciales en `.env` sean correctas
3. Que el puerto 5432 no esté bloqueado por firewall

### Error: "psycopg2 no está instalado"

**Solución:**
```bash
pip install -r requirements.txt
```

## Migración desde SQLite a PostgreSQL

Si ya tienes datos en SQLite y quieres migrarlos a PostgreSQL:

1. **Hacer backup de SQLite:**
   ```bash
   python backup_standalone.py
   ```

2. **Configurar PostgreSQL** (ver arriba)

3. **Restaurar datos** (funcionalidad pendiente de implementar)

## Ventajas de PostgreSQL sobre SQLite

- ✅ Mejor rendimiento con múltiples usuarios
- ✅ Soporte para transacciones complejas
- ✅ Mejor escalabilidad
- ✅ Funciones avanzadas de base de datos
- ✅ Backup y restauración más robustos

## Notas Importantes

⚠️ **Cambiar la contraseña del usuario admin después del primer inicio de sesión**

⚠️ **La contraseña de PostgreSQL debe ser segura y guardarse en un lugar seguro**

⚠️ **En producción, usar variables de entorno del sistema en lugar del archivo `.env`**

