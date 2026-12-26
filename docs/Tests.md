# Tests

| Stufe | Wo | Befehl | Braucht | In CI |
|---|---|---|---|---|
| Unit | `src/**/*.test.ts` (Regeln, reine Funktionen) | `pnpm test` | nichts | Tests, type check, build |
| Integration | `src/**/*.int.test.ts` (Server-Code gegen echtes Postgres: Reihen/Aufgaben, Fruchtfolge, Einkaufsliste, Frostwarnung, Push, Daten für die Android-App) | `pnpm test:int` | `TEST_DATABASE_URL` (wird geleert!) | Tests, type check, build |
| Migrationen | `src/lib/server/db/migrations.int.test.ts` | `pnpm test:int` | wie oben | Tests, type check, build |
| Schema-Drift | `pnpm db:generate` darf nichts erzeugen | – | – | Tests, type check, build |
| E2E | `e2e/` (Playwright gegen Compose-Stack, axe, Aria-Snapshots) | `pnpm e2e` | laufender Stack, siehe `e2e/README.md` | Docker build + start |
| Android | `android/app/src/test` (Adressregeln, „Heute fällig“), `androidTest` (App im Emulator gegen den Compose-Stack) | siehe [Android-App.md](Android-App.md#für-entwickler) | JDK 21, Android-SDK | Android app |

## Integrationstests lokal

```bash
createdb garden_test        # eigene, leere Datenbank – NICHT die Garten-DB
TEST_DATABASE_URL=postgres://garden:<pw>@127.0.0.1:5432/garden_test pnpm test:int
```

PowerShell: `$env:TEST_DATABASE_URL="postgres://garden:...@127.0.0.1:5432/garden_test"; pnpm test:int`

- Externe Dienste sind gestubbt: Open-Meteo über `OPEN_METEO_URL`, die Bildsuche über `WIKIMEDIA_API_URL`, der Push-Dienst über einen lokalen
  HTTPS-Server mit selbstsigniertem Zertifikat (braucht `openssl`).
- **Migrations-Upgrade:** `test/fixtures/db-0007.sql` ist ein Garten mit Daten auf Stand Migration 0007.
  Jede neuere Migration wird darauf angewendet; danach müssen alle Daten noch da und alle Tabellen
  lesbar sein. Neue Migration, die bestehende Daten bricht (z. B. `NOT NULL` ohne Default) → Test rot.
  Fixture neu bauen: Anleitung in `src/lib/server/test/make-fixture.ts`.
