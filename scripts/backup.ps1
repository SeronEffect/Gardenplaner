# Sichert die lokale Datenbank nach backups\garden-JJJJ-MM-TT_HHMMSS.dump (pg_dump, Custom-Format).
# Aufruf im Projektordner: .\scripts\backup.ps1   (Docker Desktop muss laufen)
# Zurückspielen: .\scripts\restore.ps1 backups\<datei>.dump
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot) # docker compose braucht den Projektordner

$tmp = '/tmp/garden.dump'
$name = "garden-$(Get-Date -Format 'yyyy-MM-dd_HHmmss').dump"
$ziel = Join-Path 'backups' $name
New-Item -ItemType Directory -Force 'backups' | Out-Null

# Dump im Container erzeugen und dann kopieren: eine PowerShell-Umleitung (>) würde die Binärdaten verändern
docker compose exec -T db pg_dump -U garden -d garden -Fc -f $tmp
if ($LASTEXITCODE -ne 0) { throw 'pg_dump fehlgeschlagen. Läuft die Datenbank? -> docker compose up -d db' }
# Lesbarkeit prüfen, bevor die Datei als Backup gilt
docker compose exec -T db pg_restore --list $tmp | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Dump ist nicht lesbar, kein Backup gespeichert.' }
docker compose cp "db:$tmp" $ziel
if ($LASTEXITCODE -ne 0) { throw "Kopieren nach $ziel fehlgeschlagen." }
docker compose exec -T db rm -f $tmp | Out-Null

$kb = [math]::Round((Get-Item $ziel).Length / 1KB)
Write-Host "Backup gespeichert: $ziel ($kb KB)"
