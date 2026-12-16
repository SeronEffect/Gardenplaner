// Builds the data fixture for the migration upgrade test (migrations.int.test.ts): a garden with
// rows, tasks, shopping list, diary and a push subscription, saved at the current migration.
// Only needed when the fixture should move to a newer migration (rarely):
//   createdb garden_fixture
//   DATABASE_URL=postgres://…/garden_fixture npx tsx src/lib/server/test/make-fixture.ts
//   pg_dump --data-only --column-inserts -n public "$DATABASE_URL" | grep -v -e '^\\' -e 'set_config(.search_path' > src/lib/server/test/fixtures/db-<NNNN>.sql
// then point FIXTURE_TAG in migrations.int.test.ts at that migration.
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { client, db } from '../db/index.ts';
import { seedPlants } from '../db/seed.ts';
import { seedGardenStarter } from '../db/starter.ts';
import { addEntry } from '../diary.ts';
import { savePlanting } from '../garden.ts';
import { subscribe } from '../push.ts';
import { addManualItem, listShopping, setBought, setInStock, syncShoppingList } from '../shopping.ts';
import { addManualTask } from '../tasks.ts';
import { ids, row } from './helpers.ts';

await migrate(db, { migrationsFolder: 'drizzle' });
await seedPlants(db);
await seedGardenStarter(db);

const ok = async (p: ReturnType<typeof savePlanting>) => {
	const r = await p;
	if (!r.ok) throw new Error(JSON.stringify(r.issues));
	return r.id;
};
const y2026 = (await ids('kartoffel', 'Beet 2', 2026)).season;
const y2027 = (await ids('salat')).season;
const beet2 = (await ids('salat', 'Beet 2')).bed;
await ok(savePlanting(null, await row('kartoffel', { seasonId: y2026.id, bedId: beet2.id, status: 'DONE' })));
const salat = await ok(savePlanting(null, await row('salat')));
await ok(savePlanting(null, await row('tomate', { bedId: beet2.id, offsetCm: 100, startDate: '2027-05-15', endDate: '2027-09-30', sourcing: 'SEEDLING' })));
await ok(savePlanting(null, await row('radieschen', { offsetCm: 200, lengthCm: 100 })));

await syncShoppingList(y2027.id);
const list = await listShopping(y2027.id);
await setBought(list[0].id, true);
await setInStock(list.at(-1)!.id, true);
await addManualItem(y2027.id, 'Tomatenstäbe', 6, 'Stück');
await addManualTask({ titleDe: 'Kompost umsetzen', dueStart: '2027-05-10', dueEnd: '2027-05-16', bedId: null, notesDe: null });
await addEntry({ date: '2027-05-12', type: 'HARVEST', bedId: null, plantingId: salat, speciesId: null, amount: 2, unit: 'kg', textDe: null });
await addEntry({ date: '2027-05-13', type: 'NOTE', bedId: beet2.id, plantingId: null, speciesId: null, amount: null, unit: null, textDe: 'Schnecken' });
await subscribe({ endpoint: 'https://push.example.org/sub/1', p256dh: 'BPx', auth: 'au' });
await client.end();
