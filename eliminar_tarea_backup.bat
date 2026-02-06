@echo off
chcp 65001 >nul
title Eliminar tarea de backup - SGA Loteamiento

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

set "TASK_NAME=SGA-Loteamiento-Backup"

echo Eliminando tarea programada: %TASK_NAME%
schtasks /delete /tn "%TASK_NAME%" /f

if %errorLevel% equ 0 (
    echo.
    echo [OK] La tarea programada se eliminó correctamente.
) else (
    echo.
    echo [INFO] La tarea no existe o ya fue eliminada.
)

echo.
pause

