@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title Crear Tarea Programada de Backup - SGA Loteamiento

echo ============================================================
echo   CREAR TAREA PROGRAMADA DE BACKUP - SGA LOTEAMIENTO
echo ============================================================
echo.

:: Verificar si se está ejecutando como administrador
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo [ERROR] Este script debe ejecutarse como ADMINISTRADOR.
    echo.
    echo Por favor, haga clic derecho en este archivo y seleccione
    echo "Ejecutar como administrador"
    echo.
    pause
    exit /b 1
)

:: Obtener el directorio donde está este script
set "SCRIPT_DIR=%~dp0"
set "BACKEND_DIR="

:: Lista de posibles ubicaciones del backend
set "UBICACION1=%SCRIPT_DIR%"
set "UBICACION2=%LOCALAPPDATA%\Sistema de Gestión de Loteamiento\_up_\_up_\backend_dist"
set "UBICACION3=%LOCALAPPDATA%\Sistema de Gestion de Loteamiento\_up_\_up_\backend_dist"
set "UBICACION4=%LOCALAPPDATA%\com.serinmsa.loteamiento\_up_\_up_\backend_dist"
set "UBICACION5=%LOCALAPPDATA%\com.serinmsa.loteamiento\backend_dist"
set "UBICACION6=%LOCALAPPDATA%\com.serinmsa.loteamiento\backend"

:: Verificar cada ubicación
echo Buscando backend...

:: Verificar ubicación 1 (donde está el script)
if exist "%UBICACION1%backup_standalone.py" (
    set "BACKEND_DIR=%UBICACION1%"
    goto :found
)
if exist "%UBICACION1%run_backend.py" (
    set "BACKEND_DIR=%UBICACION1%"
    goto :found
)

:: Verificar ubicación 2
if exist "%UBICACION2%\backup_standalone.py" (
    set "BACKEND_DIR=%UBICACION2%"
    goto :found
)

:: Verificar ubicación 3 (sin tilde)
if exist "%UBICACION3%\backup_standalone.py" (
    set "BACKEND_DIR=%UBICACION3%"
    goto :found
)

:: Verificar ubicación 4
if exist "%UBICACION4%\backup_standalone.py" (
    set "BACKEND_DIR=%UBICACION4%"
    goto :found
)

:: Verificar ubicación 5
if exist "%UBICACION5%\backup_standalone.py" (
    set "BACKEND_DIR=%UBICACION5%"
    goto :found
)

:: Verificar ubicación 6
if exist "%UBICACION6%\backup_standalone.py" (
    set "BACKEND_DIR=%UBICACION6%"
    goto :found
)

:: Si no encontramos, mostrar error con ubicaciones verificadas
echo.
echo [ERROR] No se encontró el backend en ninguna ubicación conocida.
echo.
echo Ubicaciones verificadas:
echo   - %UBICACION1%
echo   - %UBICACION2%
echo   - %UBICACION3%
echo   - %UBICACION4%
echo   - %UBICACION5%
echo   - %UBICACION6%
echo.
echo Por favor, indique manualmente la ruta donde se encuentra
echo el archivo "backup_standalone.py":
echo.
set /p "BACKEND_DIR=Ruta del backend: "
if not exist "%BACKEND_DIR%\backup_standalone.py" (
    echo [ERROR] No se encontró backup_standalone.py en esa ubicación.
    pause
    exit /b 1
)

:found
echo [OK] Backend encontrado en: %BACKEND_DIR%
echo.

:: Configuración por defecto
set "HORA_BACKUP=02:00"
set "FRECUENCIA=diario"
set "UBICACION_BACKUP=%USERPROFILE%\Documents\SGA-Backups"

:: Obtener ruta de la base de datos
set "DB_PATH=%LOCALAPPDATA%\Sistema de Gestión de Loteamiento\db.sqlite"
if not exist "%DB_PATH%" (
    set "DB_PATH=%LOCALAPPDATA%\Sistema de Gestion de Loteamiento\db.sqlite"
)
if not exist "%DB_PATH%" (
    set "DB_PATH=%BACKEND_DIR%\db.sqlite"
)

echo Base de datos encontrada en: %DB_PATH%
echo.

:: Preguntar configuración al usuario
echo Configuración de la tarea programada:
echo.
set /p "HORA_BACKUP=Hora de ejecución [%HORA_BACKUP%]: "
echo.
echo Frecuencia:
echo   1. Diario
echo   2. Semanal (Lunes)
echo   3. Mensual (Día 1)
set /p "FREQ_OPCION=Seleccione [1]: "

if "%FREQ_OPCION%"=="2" set "FRECUENCIA=semanal"
if "%FREQ_OPCION%"=="3" set "FRECUENCIA=mensual"

echo.
set /p "UBICACION_BACKUP=Carpeta para backups [%UBICACION_BACKUP%]: "

:: Crear carpeta de backups si no existe
if not exist "%UBICACION_BACKUP%" (
    mkdir "%UBICACION_BACKUP%"
    echo [OK] Carpeta de backups creada: %UBICACION_BACKUP%
)

:: Buscar Python
set "PYTHON_EXE="
where pythonw >nul 2>&1
if %errorLevel% equ 0 (
    for /f "delims=" %%i in ('where pythonw') do set "PYTHON_EXE=%%i"
) else (
    where python >nul 2>&1
    if %errorLevel% equ 0 (
        for /f "delims=" %%i in ('where python') do set "PYTHON_EXE=%%i"
    )
)

if "%PYTHON_EXE%"=="" (
    echo [ERROR] No se encontró Python instalado.
    pause
    exit /b 1
)

echo.
echo [OK] Python encontrado: %PYTHON_EXE%

:: Crear archivo .bat que ejecutará el backup
set "BAT_FILE=%USERPROFILE%\.sga-backup\ejecutar_backup.bat"
if not exist "%USERPROFILE%\.sga-backup" mkdir "%USERPROFILE%\.sga-backup"

echo @echo off > "%BAT_FILE%"
echo cd /d "%BACKEND_DIR%" >> "%BAT_FILE%"
echo "%PYTHON_EXE%" "%BACKEND_DIR%\backup_standalone.py" --db-path "%DB_PATH%" --output-dir "%UBICACION_BACKUP%" >> "%BAT_FILE%"

echo [OK] Script de backup creado: %BAT_FILE%

:: Nombre de la tarea
set "TASK_NAME=SGA-Loteamiento-Backup"

:: Crear script PowerShell para la tarea
echo.
echo Creando tarea programada...

:: Configurar trigger según frecuencia
if "%FRECUENCIA%"=="diario" (
    set "TRIGGER_PS=New-ScheduledTaskTrigger -Daily -At '%HORA_BACKUP%'"
)
if "%FRECUENCIA%"=="semanal" (
    set "TRIGGER_PS=New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At '%HORA_BACKUP%'"
)
if "%FRECUENCIA%"=="mensual" (
    set "TRIGGER_PS=New-ScheduledTaskTrigger -Monthly -DaysOfMonth 1 -At '%HORA_BACKUP%'"
)

:: Crear la tarea usando schtasks directamente (más compatible)
echo.

:: Eliminar tarea existente si existe
schtasks /delete /tn "%TASK_NAME%" /f >nul 2>&1

:: Configurar parámetros según frecuencia
if "%FRECUENCIA%"=="diario" (
    set "SCHTASKS_FREQ=/sc daily"
)
if "%FRECUENCIA%"=="semanal" (
    set "SCHTASKS_FREQ=/sc weekly /d MON"
)
if "%FRECUENCIA%"=="mensual" (
    set "SCHTASKS_FREQ=/sc monthly /d 1"
)

:: Crear la tarea
schtasks /create /tn "%TASK_NAME%" %SCHTASKS_FREQ% /st %HORA_BACKUP% /tr "\"%BAT_FILE%\"" /f

if %errorLevel% equ 0 (
    echo [OK] Tarea programada creada exitosamente
) else (
    echo [ERROR] No se pudo crear la tarea con schtasks
    echo.
    echo Intentando con PowerShell...
    
    :: Crear script PowerShell temporal como fallback
    set "PS_SCRIPT=%TEMP%\crear_tarea_backup.ps1"
    
    (
        echo $taskName = 'SGA-Loteamiento-Backup'
        echo $batPath = '%BAT_FILE%'
        echo try {
        echo     Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
        echo     $action = New-ScheduledTaskAction -Execute $batPath
        if "%FRECUENCIA%"=="diario" echo     $trigger = New-ScheduledTaskTrigger -Daily -At '%HORA_BACKUP%'
        if "%FRECUENCIA%"=="semanal" echo     $trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At '%HORA_BACKUP%'
        if "%FRECUENCIA%"=="mensual" echo     $trigger = New-ScheduledTaskTrigger -Monthly -DaysOfMonth 1 -At '%HORA_BACKUP%'
        echo     $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
        echo     Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Description 'Backup automatico de SGA Loteamiento' -Force
        echo     Write-Host '[OK] Tarea programada creada exitosamente con PowerShell' -ForegroundColor Green
        echo } catch {
        echo     Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
        echo }
    ) > "%PS_SCRIPT%"
    
    powershell -ExecutionPolicy Bypass -File "%PS_SCRIPT%"
    del "%PS_SCRIPT%" 2>nul
)

:: Verificar que la tarea existe
echo.
echo Verificando tarea...
schtasks /query /tn "%TASK_NAME%" >nul 2>&1
if %errorLevel% equ 0 (
    echo [OK] Tarea verificada correctamente
    schtasks /query /tn "%TASK_NAME%" /fo LIST
) else (
    echo [ADVERTENCIA] No se pudo verificar la tarea
    echo.
    echo Si la tarea no aparece, puede crearla manualmente:
    echo   1. Abra "Programador de tareas" (taskschd.msc)
    echo   2. Cree una nueva tarea basica
    echo   3. Nombre: %TASK_NAME%
    echo   4. Accion: Ejecutar "%BAT_FILE%"
    echo   5. Frecuencia: %FRECUENCIA% a las %HORA_BACKUP%
)

echo.
echo ============================================================
echo   RESUMEN
echo ============================================================
echo.
echo   Tarea: %TASK_NAME%
echo   Frecuencia: %FRECUENCIA%
echo   Hora: %HORA_BACKUP%
echo   Backups en: %UBICACION_BACKUP%
echo   Base de datos: %DB_PATH%
echo.
echo   Para verificar, abra el "Programador de tareas" de Windows
echo   y busque la tarea "%TASK_NAME%"
echo.
echo ============================================================
pause
