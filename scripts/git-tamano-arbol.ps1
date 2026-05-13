# Tamaño aproximado del contenido del repo según las reglas de Git:
# - "Trackeados": archivos que forman el índice (lo que iría en un commit al usar `git add` previo).
# - "Sin trackear y no ignorados": candidatos a `git status` que .gitignore NO excluye
#   (equivalente a lo que verías sin ? en paths ignorados).
# El push real envia objetos comprimidos/deltas; usar tambien count-objects debajo.

$ErrorActionPreference = "Stop"
$root = (git rev-parse --show-toplevel).Trim()
Set-Location $root
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new()

function Format-Mb([long]$bytes) {
  "{0:N2} MB" -f ($bytes / 1MB)
}

function Sum-GitPaths([string[]]$relativePaths) {
  $sum = [long]0
  foreach ($rel in $relativePaths) {
    if ([string]::IsNullOrWhiteSpace($rel)) { continue }
    $p = Join-Path $root $rel
    if (-not (Test-Path -LiteralPath $p)) { continue }
    $item = Get-Item -LiteralPath $p -Force
    if ($item.PSIsContainer) { continue }
    $sum += $item.Length
  }
  return $sum
}

$tracked = @(git ls-files)
$untracked = @(git ls-files --others --exclude-standard)

$tBytes = Sum-GitPaths $tracked
$uBytes = Sum-GitPaths $untracked

Write-Host "Repo (raiz): $root"
Write-Host ""
Write-Host "Archivos trackeados: $($tracked.Count)"
Write-Host "Tamano en disco (suma, sin comprimir): $(Format-Mb $tBytes)"
Write-Host ""
Write-Host "Sin trackear y NO ignorados (.gitignore / exclude): $($untracked.Count)"
Write-Host "Tamano en disco: $(Format-Mb $uBytes)"
Write-Host ""
Write-Host "Base de objetos Git (.git, comprimido en packs):"
git count-objects -vH
