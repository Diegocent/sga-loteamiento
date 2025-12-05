# Script de instalación de base de datos para Windows (PowerShell)
# Ejecutar: powershell -ExecutionPolicy Bypass -File instalar_base_datos.ps1

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "INSTALACION DE BASE DE DATOS - SGA LOTEAMIENTO" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# Obtener el directorio del script
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptDir

# Función para encontrar Python
function Find-Python {
    $pythonPaths = @()
    
    # 1. Verificar en PATH
    try {
        $python = Get-Command python -ErrorAction SilentlyContinue
        if ($python) {
            $pythonPaths += $python.Source
        }
    } catch {}
    
    try {
        $python3 = Get-Command python3 -ErrorAction SilentlyContinue
        if ($python3) {
            $pythonPaths += $python3.Source
        }
    } catch {}
    
    # 2. Buscar en ubicaciones comunes
    $commonPaths = @(
        "C:\Python39\python.exe",
        "C:\Python310\python.exe",
        "C:\Python311\python.exe",
        "C:\Python312\python.exe",
        "$env:LOCALAPPDATA\Programs\Python\Python39\python.exe",
        "$env:LOCALAPPDATA\Programs\Python\Python310\python.exe",
        "$env:LOCALAPPDATA\Programs\Python\Python311\python.exe",
        "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe",
        "C:\Program Files\Python39\python.exe",
        "C:\Program Files\Python310\python.exe",
        "C:\Program Files\Python311\python.exe",
        "C:\Program Files\Python312\python.exe"
    )
    
    foreach ($path in $commonPaths) {
        if (Test-Path $path) {
            $pythonPaths += $path
        }
    }
    
    # 3. Buscar recursivamente en Program Files (último recurso)
    if ($pythonPaths.Count -eq 0) {
        $programFiles = @("C:\Program Files", "C:\Program Files (x86)")
        foreach ($pf in $programFiles) {
            if (Test-Path $pf) {
                $found = Get-ChildItem -Path $pf -Filter "python.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
                if ($found) {
                    $pythonPaths += $found.FullName
                    break
                }
            }
        }
    }
    
    return $pythonPaths | Select-Object -First 1
}

# Encontrar Python
Write-Host "Buscando Python..." -ForegroundColor Yellow
$pythonCmd = Find-Python

if (-not $pythonCmd) {
    Write-Host ""
    Write-Host "[ERROR] Python no encontrado en el sistema" -ForegroundColor Red
    Write-Host ""
    Write-Host "Por favor instala Python 3.8 o superior desde:" -ForegroundColor Yellow
    Write-Host "  https://www.python.org/downloads/" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Durante la instalacion, marca 'Add Python to PATH'" -ForegroundColor Yellow
    Write-Host ""
    Read-Host "Presiona Enter para salir"
    exit 1
}

Write-Host "[OK] Python encontrado: $pythonCmd" -ForegroundColor Green
Write-Host ""

# Verificar que el script de instalación existe
if (-not (Test-Path "install_db.py")) {
    Write-Host "[ERROR] No se encontro el archivo install_db.py" -ForegroundColor Red
    Write-Host "Asegurate de ejecutar este script desde la carpeta backend" -ForegroundColor Yellow
    Read-Host "Presiona Enter para salir"
    exit 1
}

# Verificar dependencias
Write-Host "Verificando dependencias..." -ForegroundColor Yellow
try {
    $null = & $pythonCmd -c "import flask" 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[OK] Dependencias encontradas" -ForegroundColor Green
    } else {
        throw "Flask no encontrado"
    }
} catch {
    Write-Host ""
    Write-Host "[ADVERTENCIA] Las dependencias de Python no estan instaladas" -ForegroundColor Yellow
    Write-Host "Instalando dependencias..." -ForegroundColor Yellow
    Write-Host ""
    
    & $pythonCmd -m pip install -q -r requirements.txt
    if ($LASTEXITCODE -ne 0) {
        Write-Host ""
        Write-Host "[ERROR] No se pudieron instalar las dependencias" -ForegroundColor Red
        Write-Host "Por favor ejecuta manualmente:" -ForegroundColor Yellow
        Write-Host "  $pythonCmd -m pip install -r requirements.txt" -ForegroundColor Cyan
        Read-Host "Presiona Enter para salir"
        exit 1
    }
    Write-Host "[OK] Dependencias instaladas" -ForegroundColor Green
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "Ejecutando instalacion de base de datos..." -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# Ejecutar el script de instalación
& $pythonCmd install_db.py

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Green
    Write-Host "[OK] Instalacion completada exitosamente" -ForegroundColor Green
    Write-Host "============================================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "Credenciales de acceso:" -ForegroundColor Yellow
    Write-Host "  Usuario: admin" -ForegroundColor White
    Write-Host "  Contrasena: admin123" -ForegroundColor White
    Write-Host ""
    Write-Host "IMPORTANTE: Cambia la contrasena despues del primer inicio de sesion" -ForegroundColor Yellow
    Write-Host "============================================================" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Red
    Write-Host "[ERROR] La instalacion fallo" -ForegroundColor Red
    Write-Host "============================================================" -ForegroundColor Red
    Write-Host ""
    Write-Host "Revisa los mensajes de error arriba para mas detalles" -ForegroundColor Yellow
}

Write-Host ""
Read-Host "Presiona Enter para salir"

