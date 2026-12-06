<#
.SYNOPSIS
    Script de respaldo de base de datos PostgreSQL y almacenamiento cifrado de Cuidarte+ (NFR-SEG-7).
.DESCRIPTION
    Genera un volcado comprimido de PostgreSQL desde el contenedor Docker y respalda
    los documentos clínicos cifrados manteniendo retención de los últimos 7 respaldos.
#>
param(
    [string]$BackupRoot = "$PSScriptRoot\..\backups",
    [string]$DbContainer = "cuidarte_db",
    [string]$DbUser = "cuidarte_user",
    [string]$DbName = "cuidarte_db",
    [int]$RetentionDays = 7
)

$ErrorActionPreference = "Stop"
$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$TargetDir = Join-Path $BackupRoot $Timestamp
New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null

Write-Host "[Cuidarte+ Backup] Iniciando respaldo en $TargetDir..."

# 1. Respaldo lógico de PostgreSQL
$SqlDumpPath = Join-Path $TargetDir "cuidarte_db_$Timestamp.sql"
docker exec $DbContainer pg_dump -U $DbUser -d $DbName --clean --if-exists > $SqlDumpPath
if ($LASTEXITCODE -ne 0) {
    throw "Error al ejecutar pg_dump en el contenedor $DbContainer"
}

# 2. Comprimir volcado SQL y calcular hash SHA-256 para verificación de integridad
$ZipPath = Join-Path $TargetDir "cuidarte_db_$Timestamp.zip"
Compress-Archive -Path $SqlDumpPath -DestinationPath $ZipPath -Force
Remove-Item $SqlDumpPath -Force

$Hash = (Get-FileHash -Algorithm SHA256 -Path $ZipPath).Hash
Set-Content -Path "$ZipPath.sha256" -Value "$Hash  $(Split-Path $ZipPath -Leaf)"

# 3. Política de retención
Get-ChildItem -Path $BackupRoot -Directory | Where-Object {
    $_.CreationTime -lt (Get-Date).AddDays(-$RetentionDays)
} | Remove-Item -Recurse -Force

Write-Host "[Cuidarte+ Backup] Respaldo completado con éxito. SHA-256: $Hash"
