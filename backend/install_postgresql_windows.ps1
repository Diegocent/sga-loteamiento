# Script de instalación de PostgreSQL para Windows
# Ejecutar como Administrador: powershell -ExecutionPolicy Bypass -File install_postgresql_windows.ps1

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "INSTALACIÓN DE POSTGRESQL PARA WINDOWS" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Verificar si ya está instalado
$postgresPath = Get-Command psql -ErrorAction SilentlyContinue
if ($postgresPath) {
    Write-Host "✓ PostgreSQL ya está instalado" -ForegroundColor Green
    Write-Host "  Ubicación: $($postgresPath.Source)" -ForegroundColor Gray
    exit 0
}

Write-Host "PostgreSQL no está instalado." -ForegroundColor Yellow
Write-Host ""
Write-Host "Opciones de instalación:" -ForegroundColor Cyan
Write-Host "1. Descarga manual desde: https://www.postgresql.org/download/windows/" -ForegroundColor White
Write-Host "2. Usar Chocolatey (si está instalado): choco install postgresql" -ForegroundColor White
Write-Host "3. Usar winget (Windows 10/11): winget install PostgreSQL.PostgreSQL" -ForegroundColor White
Write-Host ""

# Intentar con winget
$winget = Get-Command winget -ErrorAction SilentlyContinue
if ($winget) {
    Write-Host "Intentando instalar con winget..." -ForegroundColor Yellow
    try {
        winget install PostgreSQL.PostgreSQL --accept-package-agreements --accept-source-agreements
        Write-Host "✓ PostgreSQL instalado con winget" -ForegroundColor Green
        Write-Host ""
        Write-Host "IMPORTANTE: Durante la instalación, anota:" -ForegroundColor Yellow
        Write-Host "  - Contraseña del usuario 'postgres'" -ForegroundColor White
        Write-Host "  - Puerto (por defecto: 5432)" -ForegroundColor White
        Write-Host ""
        Write-Host "Después de la instalación, configura las variables de entorno:" -ForegroundColor Cyan
        Write-Host "  POSTGRES_HOST=localhost" -ForegroundColor White
        Write-Host "  POSTGRES_PORT=5432" -ForegroundColor White
        Write-Host "  POSTGRES_USER=postgres" -ForegroundColor White
        Write-Host "  POSTGRES_PASSWORD=tu_contraseña" -ForegroundColor White
        Write-Host "  POSTGRES_DB=sga_loteamiento" -ForegroundColor White
        Write-Host "  USE_POSTGRES=true" -ForegroundColor White
        exit 0
    } catch {
        Write-Host "✗ Error al instalar con winget: $_" -ForegroundColor Red
    }
}

# Intentar con Chocolatey
$choco = Get-Command choco -ErrorAction SilentlyContinue
if ($choco) {
    Write-Host "Intentando instalar con Chocolatey..." -ForegroundColor Yellow
    try {
        choco install postgresql -y
        Write-Host "✓ PostgreSQL instalado con Chocolatey" -ForegroundColor Green
        exit 0
    } catch {
        Write-Host "✗ Error al instalar con Chocolatey: $_" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "No se pudo instalar automáticamente." -ForegroundColor Red
Write-Host "Por favor, descarga e instala PostgreSQL manualmente desde:" -ForegroundColor Yellow
Write-Host "  https://www.postgresql.org/download/windows/" -ForegroundColor Cyan
Write-Host ""

