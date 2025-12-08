# Script para instalar Python automáticamente en Windows
# Ejecutar como Administrador: powershell -ExecutionPolicy Bypass -File instalar_python_windows.ps1

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "INSTALACION DE PYTHON PARA WINDOWS" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Verificar si Python ya está instalado
$python = Get-Command python -ErrorAction SilentlyContinue
if ($python) {
    $version = python --version 2>&1
    Write-Host "✓ Python ya está instalado: $version" -ForegroundColor Green
    exit 0
}

$python3 = Get-Command python3 -ErrorAction SilentlyContinue
if ($python3) {
    $version = python3 --version 2>&1
    Write-Host "✓ Python ya está instalado: $version" -ForegroundColor Green
    exit 0
}

Write-Host "Python no está instalado." -ForegroundColor Yellow
Write-Host ""

# Intentar instalar con winget
$winget = Get-Command winget -ErrorAction SilentlyContinue
if ($winget) {
    Write-Host "Intentando instalar Python con winget..." -ForegroundColor Yellow
    Write-Host ""
    try {
        winget install Python.Python.3.11 --accept-package-agreements --accept-source-agreements --silent
        if ($LASTEXITCODE -eq 0) {
            Write-Host ""
            Write-Host "✓ Python instalado con winget" -ForegroundColor Green
            Write-Host ""
            Write-Host "IMPORTANTE:" -ForegroundColor Yellow
            Write-Host "1. Reinicia la aplicacion para que detecte Python" -ForegroundColor White
            Write-Host "2. Si Python no se detecta, agrega Python al PATH manualmente:" -ForegroundColor White
            Write-Host "   - Busca 'Variables de entorno' en Windows" -ForegroundColor White
            Write-Host "   - Agrega la ruta de Python al PATH del sistema" -ForegroundColor White
            exit 0
        }
    } catch {
        Write-Host "✗ Error al instalar con winget: $_" -ForegroundColor Red
    }
}

# Intentar con Chocolatey
$choco = Get-Command choco -ErrorAction SilentlyContinue
if ($choco) {
    Write-Host "Intentando instalar Python con Chocolatey..." -ForegroundColor Yellow
    Write-Host ""
    try {
        choco install python -y
        if ($LASTEXITCODE -eq 0) {
            Write-Host ""
            Write-Host "✓ Python instalado con Chocolatey" -ForegroundColor Green
            Write-Host ""
            Write-Host "IMPORTANTE: Reinicia la aplicacion para que detecte Python" -ForegroundColor Yellow
            exit 0
        }
    } catch {
        Write-Host "✗ Error al instalar con Chocolatey: $_" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "No se pudo instalar Python automáticamente." -ForegroundColor Red
Write-Host ""
Write-Host "Por favor instala Python manualmente:" -ForegroundColor Yellow
Write-Host "1. Descarga desde: https://www.python.org/downloads/" -ForegroundColor Cyan
Write-Host "2. Durante la instalacion, marca 'Add Python to PATH'" -ForegroundColor White
Write-Host "3. Reinicia la aplicacion despues de instalar" -ForegroundColor White
Write-Host ""
Write-Host "O ejecuta en PowerShell (como Administrador):" -ForegroundColor Yellow
Write-Host "  winget install Python.Python.3.11" -ForegroundColor Cyan
Write-Host ""

