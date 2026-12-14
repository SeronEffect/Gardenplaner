# Spielt ein Backup in die lokale Datenbank zurück. ERSETZT alle aktuellen Daten.
# Aufruf im Projektordner: .\scripts\restore.ps1 backups\garden-JJJJ-MM-TT_HHMMSS.dump
# Vorher wird automatisch ein Sicherheits-Backup des aktuellen Stands angelegt.
param([Parameter(Mandatory = $true)][string]$Datei)
$ErrorActionPreference = 'Stop'
$Datei = (Resolve-Path $Datei).Path # vor dem Ordnerwechsel, damit relative Pfade stimmen
Set-Location (Split-Path -Parent $PSScriptRoot)

$antwort = Read-Host "Alle aktuellen Gartendaten werden durch '$(Split-Path -Leaf $Datei)' ersetzt. Fortfahren? (ja/nein)"
if ($antwort -ne 'ja') { Write-Host 'Abgebrochen, nichts geändert.'; exit 1 }

$tmp = '/tmp/restore.dump'
docker compose cp $Datei "db:$tmp"
if ($LASTEXITCODE -ne 0) { throw 'Kopieren in den Datenbank-Container fehlgeschlagen.' }

& "$PSScriptRoot/backup.ps1" # Sicherheits-Backup, falls das falsche Backup gewählt wurde
docker compose stop app | Out-Null # keine Schreibzugriffe während des Zurückspielens (läuft nur unter Docker)
docker compose exec -T db pg_restore -U garden -d garden --clean --if-exists --no-owner --single-transaction $tmp
$ok = $LASTEXITCODE -eq 0
docker compose exec -T db rm -f $tmp | Out-Null
docker compose start app | Out-Null
if (-not $ok) { throw 'pg_restore fehlgeschlagen; die Daten sind unverändert (eine Transaktion).' }
Write-Host 'Backup zurückgespielt. App: http://localhost:3000'
