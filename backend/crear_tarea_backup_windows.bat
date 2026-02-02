@echo off
REM Script para crear una tarea programada en Windows que ejecute backups automáticos
REM Este script debe ejecutarse como Administrador
REM 
REM La tarea se ejecutará diariamente a las 2:00 AM

echo ========================================
echo Creando tarea programada de Backup
echo ========================================
echo.

REM Obtener la ruta del script actual
set SCRIPT_DIR=%~dp0
set BACKUP_SCRIPT=%SCRIPT_DIR%backup_standalone.py
set PYTHON_EXE=python

REM Verificar que Python esté disponible
where python >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Python no encontrado en el PATH
    echo Por favor, asegurese de que Python este instalado y en el PATH
    pause
    exit /b 1
)

REM Verificar que el script de backup existe
if not exist "%BACKUP_SCRIPT%" (
    echo ERROR: No se encontro el script de backup: %BACKUP_SCRIPT%
    pause
    exit /b 1
)

REM Obtener la ruta de la base de datos (por defecto en el mismo directorio)
set DB_PATH=%SCRIPT_DIR%db.sqlite
if not exist "%DB_PATH%" (
    REM Intentar buscar en resources (Tauri)
    set DB_PATH=%SCRIPT_DIR%resources\db.sqlite
)

REM Crear el comando para la tarea
set TASK_NAME="SGA-Loteamiento-Backup-Automatico"
set TASK_DESCRIPTION="Backup automatico diario de la base de datos SQLite"
set TASK_COMMAND=schtasks /create /tn %TASK_NAME% /tr "\"%PYTHON_EXE%\" \"%BACKUP_SCRIPT%\" --db-path \"%DB_PATH%\" --output-dir \"%SCRIPT_DIR%backups\"" /sc daily /st 02:00 /ru SYSTEM /f

echo Creando tarea programada...
echo Nombre: %TASK_NAME%
echo Descripcion: %TASK_DESCRIPTION%
echo Hora: 02:00 AM diariamente
echo Script: %BACKUP_SCRIPT%
echo Base de datos: %DB_PATH%
echo.

REM Crear la tarea
%TASK_COMMAND%

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ========================================
    echo Tarea creada exitosamente!
    echo ========================================
    echo.
    echo La tarea se ejecutara diariamente a las 2:00 AM
    echo Los backups se guardaran en: %SCRIPT_DIR%backups
    echo.
    echo Para verificar la tarea, ejecute:
    echo   schtasks /query /tn %TASK_NAME%
    echo.
    echo Para eliminar la tarea, ejecute:
    echo   schtasks /delete /tn %TASK_NAME% /f
    echo.
) else (
    echo.
    echo ========================================
    echo ERROR al crear la tarea
    echo ========================================
    echo.
    echo Asegurese de ejecutar este script como Administrador
    echo Haga clic derecho en el archivo y seleccione "Ejecutar como administrador"
    echo.
)

pause

