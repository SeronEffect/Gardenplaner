# E2E-Tests (Playwright)

Klicken die echte App durch: Login, Lageplan per Maus, Planung, Kalender, Gartenmodus am Handy,
PWA/Offline, dazu axe (Barrierefreiheit) und Aria-Snapshots (Seitenstruktur) für jede Hauptseite.
In CI laufen sie im Job „Docker build + start“ gegen den Compose-Stack.

## Lokal starten

```bash
# 1. App + DB mit festem Datum (2027-05-12) starten
docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d --build --wait
# 2. Browser einmalig installieren
pnpm exec playwright install chromium
# 3. Tests (DB-Passwort aus .env)
E2E_DATABASE_URL=postgres://garden:<POSTGRES_PASSWORD>@127.0.0.1:5432/garden pnpm e2e
```

PowerShell: `$env:E2E_DATABASE_URL="postgres://garden:...@127.0.0.1:5432/garden"; pnpm e2e`

**Achtung:** Die Tests setzen die Datenbank vor und nach jedem Test auf den Stand nach dem Start
zurück. Nie gegen die echten Gartendaten laufen lassen, nur gegen einen frischen Stack
(`docker compose down -v` löscht ihn wieder).

## Wichtig zu wissen

- **Festes Datum:** `GARDEN_TODAY` (Server) und `page.clock` (Browser) stehen auf 12.05.2027.
- **Aria-Snapshots** (`pages.spec.ts-snapshots/`): Ändert sich eine Seite gewollt, neu erzeugen mit
  `pnpm e2e --update-snapshots` und die Änderung im Diff prüfen.
- **Testdaten:** `e2e/db.ts` kopiert den Startzustand in das Schema `e2e_snap` und stellt ihn vor
  jedem Test wieder her. Tests laufen deshalb nacheinander (`workers: 1`).
- Ein Fehler in der Browser-Konsole lässt jeden Test scheitern.
