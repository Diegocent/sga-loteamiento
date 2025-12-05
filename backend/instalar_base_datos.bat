@echo off
REM Script de instalación de base de datos para Windows
REM Ejecuta la instalación de PostgreSQL o SQLite automáticamente

echo ============================================================
echo INSTALACION DE BASE DE DATOS - SGA LOTEAMIENTO
echo ============================================================
echo.

REM Obtener el directorio del script
set SCRIPT_DIR=%~dp0
cd /d "%SCRIPT_DIR%"

REM Intentar encontrar Python
set PYTHON_CMD=

REM 1. Verificar si Python está en el PATH
python --version >nul 2>&1
if %errorlevel% == 0 (
    set PYTHON_CMD=python
    echo [OK] Python encontrado en PATH
    goto :found_python
)

REM 2. Verificar python3
python3 --version >nul 2>&1
if %errorlevel% == 0 (
    set PYTHON_CMD=python3
    echo [OK] Python3 encontrado en PATH
    goto :found_python
)

REM 3. Buscar Python en ubicaciones comunes de Windows
if exist "C:\Python39\python.exe" (
    set PYTHON_CMD=C:\Python39\python.exe
    echo [OK] Python encontrado en C:\Python39
    goto :found_python
)

if exist "C:\Python310\python.exe" (
    set PYTHON_CMD=C:\Python310\python.exe
    echo [OK] Python encontrado en C:\Python310
    goto :found_python
)

if exist "C:\Python311\python.exe" (
    set PYTHON_CMD=C:\Python311\python.exe
    echo [OK] Python encontrado en C:\Python311
    goto :found_python
)

if exist "C:\Python312\python.exe" (
    set PYTHON_CMD=C:\Python312\python.exe
    echo [OK] Python encontrado en C:\Python312
    goto :found_python
)

REM 4. Buscar en AppData (instalación de usuario)
if exist "%LOCALAPPDATA%\Programs\Python\Python39\python.exe" (
    set PYTHON_CMD=%LOCALAPPDATA%\Programs\Python\Python39\python.exe
    echo [OK] Python encontrado en AppData
    goto :found_python
)

if exist "%LOCALAPPDATA%\Programs\Python\Python310\python.exe" (
    set PYTHON_CMD=%LOCALAPPDATA%\Programs\Python\Python310\python.exe
    echo [OK] Python encontrado en AppData
    goto :found_python
)

if exist "%LOCALAPPDATA%\Programs\Python\Python311\python.exe" (
    set PYTHON_CMD=%LOCALAPPDATA%\Programs\Python\Python311\python.exe
    echo [OK] Python encontrado en AppData
    goto :found_python
)

if exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" (
    set PYTHON_CMD=%LOCALAPPDATA%\Programs\Python\Python312\python.exe
    echo [OK] Python encontrado en AppData
    goto :found_python
)

REM 5. Buscar en Program Files
if exist "C:\Program Files\Python39\python.exe" (
    set PYTHON_CMD=C:\Program Files\Python39\python.exe
    echo [OK] Python encontrado en Program Files
    goto :found_python
)

if exist "C:\Program Files\Python310\python.exe" (
    set PYTHON_CMD=C:\Program Files\Python310\python.exe
    echo [OK] Python encontrado en Program Files
    goto :found_python
)

if exist "C:\Program Files\Python311\python.exe" (
    set PYTHON_CMD=C:\Program Files\Python311\python.exe
    echo [OK] Python encontrado en Program Files
    goto :found_python
)

if exist "C:\Program Files\Python312\python.exe" (
    set PYTHON_CMD=C:\Program Files\Python312\python.exe
    echo [OK] Python encontrado en Program Files
    goto :found_python
)

REM Si no se encontró Python
echo.
echo [ERROR] Python no encontrado en el sistema
echo.
echo Por favor instala Python 3.8 o superior desde:
echo https://www.python.org/downloads/
echo.
echo Durante la instalacion, marca "Add Python to PATH"
echo.
pause
exit /b 1

:found_python
echo.
echo Usando: %PYTHON_CMD%
echo.

REM Verificar que el script de instalación existe
if not exist "install_db.py" (
    echo [ERROR] No se encontro el archivo install_db.py
    echo Asegurate de ejecutar este script desde la carpeta backend
    pause
    exit /b 1
)

REM Verificar que requirements.txt existe
if not exist "requirements.txt" (
    echo [ERROR] No se encontro requirements.txt
    pause
    exit /b 1
)

REM Verificar si las dependencias están instaladas
echo Verificando dependencias...
%PYTHON_CMD% -c "import flask" >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo [ADVERTENCIA] Las dependencias de Python no estan instaladas
    echo Instalando dependencias...
    echo.
    %PYTHON_CMD% -m pip install -q -r requirements.txt
    if %errorlevel% neq 0 (
        echo.
        echo [ERROR] No se pudieron instalar las dependencias
        echo Por favor ejecuta manualmente:
        echo   %PYTHON_CMD% -m pip install -r requirements.txt
        pause
        exit /b 1
    )
    echo [OK] Dependencias instaladas
) else (
    echo [OK] Dependencias encontradas
)

echo.
echo ============================================================
echo Ejecutando instalacion de base de datos...
echo ============================================================
echo.

REM Ejecutar el script de instalación
%PYTHON_CMD% install_db.py

if %errorlevel% == 0 (
    echo.
    echo ============================================================
    echo [OK] Instalacion completada exitosamente
    echo ============================================================
    echo.
    echo Credenciales de acceso:
    echo   Usuario: admin
    echo   Contrasena: admin123
    echo.
    echo IMPORTANTE: Cambia la contrasena despues del primer inicio de sesion
    echo ============================================================
) else (
    echo.
    echo ============================================================
    echo [ERROR] La instalacion fallo
    echo ============================================================
    echo.
    echo Revisa los mensajes de error arriba para mas detalles
)

echo.
pause

