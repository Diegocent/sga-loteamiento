# Script para preparar el backend para el instalador
# Se ejecuta automáticamente antes del build de Tauri

$ErrorActionPreference = "SilentlyContinue"

$backendSrc = Join-Path $PSScriptRoot "..\backend"
$backendDist = Join-Path $PSScriptRoot "..\backend_dist"

Write-Host "Preparando backend para el instalador..." -ForegroundColor Cyan

# Eliminar carpeta anterior si existe
if (Test-Path $backendDist) {
    Remove-Item -Recurse -Force $backendDist
}

# Crear carpeta
New-Item -ItemType Directory -Path $backendDist | Out-Null

# Copiar archivos Python principales (excluyendo migraciones y db)
Get-ChildItem "$backendSrc\*.py" | Where-Object { 
    $_.Name -notmatch "^migrate_" -and 
    $_.Name -ne "add_ciudad_column.py" -and
    $_.Name -ne "reset_cobranzas_y_cuotas.py" -and
    $_.Name -ne "verificar_usuario_admin.py"
} | ForEach-Object {
    Copy-Item $_.FullName $backendDist -Force
}

# Copiar requirements.txt
Copy-Item "$backendSrc\requirements.txt" $backendDist -Force

# Copiar carpeta routes
if (Test-Path "$backendSrc\routes") {
    Copy-Item "$backendSrc\routes" "$backendDist\routes" -Recurse -Force
    # Eliminar __pycache__ de routes
    Get-ChildItem "$backendDist\routes\__pycache__" -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force
}

# Copiar carpeta utils
if (Test-Path "$backendSrc\utils") {
    Copy-Item "$backendSrc\utils" "$backendDist\utils" -Recurse -Force
    # Eliminar __pycache__ de utils
    Get-ChildItem "$backendDist\utils\__pycache__" -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force
}

# Eliminar cualquier __pycache__ restante
Get-ChildItem -Path $backendDist -Recurse -Directory -Filter "__pycache__" -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force

# Copiar el archivo .bat de creación de tarea al backend_dist
$batFile = Join-Path $PSScriptRoot "..\crear_tarea_backup.bat"
if (Test-Path $batFile) {
    Copy-Item $batFile $backendDist -Force
    Write-Host "[OK] Archivo crear_tarea_backup.bat copiado" -ForegroundColor Green
}

Write-Host "Backend preparado en: $backendDist" -ForegroundColor Green
