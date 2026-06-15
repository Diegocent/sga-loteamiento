# Arranca Tauri en desarrollo con Node, Rust y Python 3.12 en PATH.
$paths = @(
  "C:\Program Files\nodejs",
  "$env:USERPROFILE\.cargo\bin",
  "$env:LOCALAPPDATA\Programs\Python\Python312",
  "$env:LOCALAPPDATA\Programs\Python\Python312\Scripts"
)
foreach ($p in $paths) {
  if ((Test-Path $p) -and ($env:Path -split ';' -notcontains $p)) {
    $env:Path = "$p;$env:Path"
  }
}
$env:PY_PYTHON = "3.12"

if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
  Write-Host "ERROR: npm no encontrado. Verifica que Node.js este instalado en C:\Program Files\nodejs" -ForegroundColor Red
  exit 1
}

Write-Host "Node: $(node --version) | npm: $(npm.cmd --version) | Python: $(python --version)" -ForegroundColor Cyan
npm.cmd run tauri:dev
