# Gardenplaner

Planning tool for a vegetable garden / allotment: beds and rows, crop rotation across years,
weekly garden calendar (pre-culture, sowing, planting out, fertilizing, harvest, aftercare),
plant cards, bed history, succession sowing, green manure, shopping list.
Later: weather data (Open-Meteo) and sensors (temperature, humidity, light).

UI language: German. Code: English. Spec: [docs/P0-Spezifikation.md](docs/P0-Spezifikation.md).

**Self-hosting:** every user runs their own instance (Docker Compose, image `ghcr.io/seroneffect/gardenplaner`),
nothing is shared between instances. Guide (German): [docs/Selbst-hosten.md](docs/Selbst-hosten.md).
First steps in the app (German, with screenshots): [docs/Erste-Schritte.md](docs/Erste-Schritte.md).
Own plants: open pack format, see [docs/Pflanzenformat.md](docs/Pflanzenformat.md).

## Status

| Phase | Content | Status |
|---|---|---|
| P0 | Spec, data model, wireframes | ✅ |
| P1 | Plant database + plant cards | ✅ |
| P2 | Beds, rows, seasons, history | ✅ |
| P3 | Tasks + weekly calendar | ✅ |
| P4 | Rotation, neighbours, succession, green manure | ✅ |
| P5 | Suggestions, shopping list, diary | ✅ |
| P6 | Login, PWA/offline, garden mode (done) · online hosting (open) | 🔶 |
| P7 | Weather + sensors | – |

## Stack

SvelteKit 3 (TypeScript, Svelte 5) · Drizzle ORM · PostgreSQL 16 · Docker · Vitest

## Getting started

Requirements: Node ≥ 22.17, pnpm (`corepack enable`), Docker.

```bash
cp .env.example .env          # set POSTGRES_PASSWORD and the same password in DATABASE_URL
docker compose up -d db       # Postgres on localhost:5432
pnpm install
pnpm dev                      # http://localhost:5173 – applies migrations + plant data on start
```

Run everything in Docker instead: `docker compose up -d --build` → http://localhost:3000

### First start and login

On the first visit every page leads to the setup (`/einrichtung`): password, location, card pack yes/no.
Afterwards a password can only be changed **on the server**:

```bash
pnpm passwort                 # asks twice, min. 10 characters; --entfernen → setup runs again
# in Docker:
docker compose exec app reset-password
```

Changing the password logs out every device. On the phone, open the app and "Zum Startbildschirm hinzufügen" –
it starts in the garden mode (`/garten`) and shows the last loaded pages offline.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Dev server (loads `.env`) |
| `pnpm passwort [--entfernen]` | Set or remove the login password |
| `pnpm test` | Unit tests (date logic, plant data consistency, picture lookup) |
| `pnpm check` | Type check |
| `pnpm build` / `pnpm start` | Production build / run it (`scripts/serve.ts`, origin per request) |
| `pnpm db:generate` | Create a migration after changing `src/lib/server/db/schema.ts` |
| `pnpm db:studio` | Browse the database |
| `pnpm images:fetch [--force]` | Look up plant pictures by hand (the app does it after setup, start and import); `--force` replaces existing ones |
| `.\scripts\backup.ps1` | Windows: dump the Docker database to `backups\garden-<date_time>.dump` |
| `.\scripts\restore.ps1 <file>` | Windows: replace all data with a dump (asks first, makes a safety backup) |

## Project layout

```
pflanzen/                   our card pack (JSON, CC BY-NC-SA 4.0) + JSON schema of the pack format
src/lib/data/plants.ts      loads/validates plant packs (spec §5)
src/lib/data/sources.ts     source registry (BZfE, BUND, …)
src/lib/rules/timeline.ts   date logic: culture steps → date windows, year strip
src/lib/server/db/          schema, connection, seeding
src/routes/pflanzen/        plant library + plant card
src/routes/gartenplan/      garden map, beds, rows, history
src/lib/rules/space.ts      space rules for rows (fit, overlap, next free position)
src/lib/rules/tasks.ts      task generation from plantings (spec §4.4)
src/routes/kalender/        weekly calendar · src/routes/+page.svelte overview
src/lib/server/images.ts    picture lookup in the background (Wikimedia)
scripts/                    server entry, password, backup
drizzle/                    SQL migrations
```

Our plant data lives in `pflanzen/gardenplaner-karten.json` and is written to the database on every
server start (unless switched off in the setup), so corrections are a normal change to that file. Pictures fetched once are kept.

## License

Code: [AGPL-3.0](LICENSE). Plant card pack (`pflanzen/gardenplaner-karten.json`): [CC BY-NC-SA 4.0](pflanzen/LICENSE).
Plant pictures: Wikimedia Commons, licence and author shown on each card.
