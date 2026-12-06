<#
.SYNOPSIS
    Ejecuta análisis completo en SonarQube Community vía Docker (sin instalar Java ni SonarScanner).
.EXAMPLE
    .\scripts\run-sonar.ps1 -Token "sqp_tu_token_generado_en_localhost_9000"
#>
param(
    [Parameter(Mandatory = $false)]
    [string]$Token = $env:SONAR_TOKEN,
    [string]$HostUrl = "http://host.docker.internal:9000"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path "$PSScriptRoot\.."

Write-Host "[1/3] Generando reporte de cobertura LCOV con Jest..." -ForegroundColor Cyan
Push-Location "$RepoRoot\backend"
npm run test:coverage
if ($LASTEXITCODE -ne 0) {
    Pop-Location
    throw "Fallaron las pruebas unitarias/integración."
}
Pop-Location

Write-Host "[2/3] Verificando disponibilidad de SonarQube en http://localhost:9000..." -ForegroundColor Cyan
try {
    $status = Invoke-RestMethod -Uri "http://localhost:9000/api/system/status" -TimeoutSec 5
    Write-Host "SonarQube estado: $($status.status)" -ForegroundColor Green
} catch {
    Write-Host "SonarQube no está corriendo. Levantando contenedor docker-compose.sonar.yml..." -ForegroundColor Yellow
    Push-Location $RepoRoot
    docker compose -f docker-compose.sonar.yml up -d
    Pop-Location
    Write-Host "Esperando a que SonarQube termine de inicializar (puede tardar 45-90 segundos)..." -ForegroundColor Yellow
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 5
        try {
            $status = Invoke-RestMethod -Uri "http://localhost:9000/api/system/status" -TimeoutSec 3
            if ($status.status -eq "UP") {
                Write-Host "SonarQube listo en http://localhost:9000 !" -ForegroundColor Green
                break
            }
        } catch {}
    }
}

if (-not $Token) {
    Write-Host ""
    Write-Host "PASO MANUAL UNICO PARA OBTENER EL TOKEN:" -ForegroundColor Yellow
    Write-Host "1. Abre http://localhost:9000 (usuario: admin / clave inicial: admin)."
    Write-Host "2. Cambia la clave si te lo pide y ve a: My Account -> Security -> Generate Token."
    Write-Host "3. Ejecuta nuevamente este comando con tu token:"
    Write-Host '   .\scripts\run-sonar.ps1 -Token "TU_TOKEN_AQUI"' -ForegroundColor Cyan
    exit 0
}

Write-Host "[3/3] Ejecutando SonarScanner CLI vía Docker..." -ForegroundColor Cyan
docker run --rm `
  --add-host=host.docker.internal:host-gateway `
  -e SONAR_HOST_URL="$HostUrl" `
  -e SONAR_TOKEN="$Token" `
  -v "${RepoRoot}:/usr/src" `
  sonarsource/sonar-scanner-cli

if ($LASTEXITCODE -ne 0) {
    throw "SonarScanner finalizó con error."
}

Write-Host ""
Write-Host "Analisis completado! Revisa tus indicadores en: http://localhost:9000/dashboard?id=cuidarte-plus" -ForegroundColor Green
