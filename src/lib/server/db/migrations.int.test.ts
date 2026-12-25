// Migrations: fresh database and upgrade of a database that already holds a garden.
// The fixture (test/fixtures/db-0007.sql, built by test/make-fixture.ts) is data saved at migration
// 0007. Every later migration is applied on top of it, so a new migration that breaks existing
// data (NOT NULL without default, renamed column, wrong cast …) fails here before it reaches the server.
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getTableName, is } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import * as schema from './schema.ts';
import { seedPlants } from './seed.ts';
import { seedGardenStarter } from './starter.ts';

const FIXTURE_TAG = '0007_push_frost_stock';
const FIXTURE = 'src/lib/server/test/fixtures/db-0007.sql';

const base = new URL(process.env.TEST_DATABASE_URL!);
const name = `${base.pathname.slice(1)}_mig`;
const admin = postgres(process.env.TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
const url = Object.assign(new URL(base), { pathname: `/${name}` }).toString();
let client: postgres.Sql;

beforeEach(async () => {
	await client?.end();
	await admin.unsafe(`drop database if exists "${name}" with (force)`);
	await admin.unsafe(`create database "${name}"`);
	client = postgres(url, { max: 1, onnotice: () => {} });
});
afterAll(async () => {
	await client?.end();
	await admin.unsafe(`drop database if exists "${name}" with (force)`);
	await admin.end();
});

const tables: PgTable[] = (Object.values(schema) as unknown[]).filter((v): v is PgTable => is(v, PgTable));
async function counts() {
	const out: Record<string, number> = {};
	for (const tb of tables) {
		const n = getTableName(tb);
		// Tables of newer migrations do not exist yet before the upgrade
		if (!(await client`select to_regclass(${`public.${n}`}) as t`)[0].t) continue;
		out[n] = (await client.unsafe(`select count(*)::int as n from public."${n}"`))[0].n;
	}
	return out;
}
/** Every table and column the code knows can be read (schema.ts matches the migrated database) */
async function readAll(db: ReturnType<typeof drizzle>) {
	for (const tb of tables) await db.select().from(tb).limit(1);
}

/** Migrations folder with the journal cut after `tag` */
function migrationsUpTo(tag: string) {
	const dir = mkdtempSync(join(tmpdir(), 'mig-'));
	cpSync('drizzle', dir, { recursive: true });
	const journalPath = join(dir, 'meta', '_journal.json');
	const journal = JSON.parse(readFileSync(journalPath, 'utf8'));
	const end = journal.entries.findIndex((e: { tag: string }) => e.tag === tag);
	if (end < 0) throw new Error(`Migration ${tag} fehlt`);
	journal.entries = journal.entries.slice(0, end + 1);
	writeFileSync(journalPath, JSON.stringify(journal));
	return dir;
}

describe('Migrationen', () => {
	it('leere Datenbank: alle Migrationen, Pflanzendaten und Startgarten; ein Neustart ändert nichts', async () => {
		const db = drizzle(client, { schema });
		await migrate(db, { migrationsFolder: 'drizzle' });
		await seedPlants(db);
		await seedGardenStarter(db);
		const first = await counts();
		expect(first.species).toBeGreaterThan(40);
		expect(first.beds).toBe(5);

		await migrate(db, { migrationsFolder: 'drizzle' });
		await seedPlants(db);
		await seedGardenStarter(db);
		expect(await counts()).toEqual(first);
		await readAll(db);
	});

	it(`Upgrade: Garten mit Daten von ${FIXTURE_TAG} auf den neuesten Stand`, async () => {
		const db = drizzle(client, { schema });
		await migrate(db, { migrationsFolder: migrationsUpTo(FIXTURE_TAG) });
		await client.begin(async (tx) => {
			await tx`set local session_replication_role = replica`;
			await tx.unsafe(readFileSync(FIXTURE, 'utf8'));
		});
		const before = await counts();
		expect(before.plantings).toBe(4);

		await migrate(db, { migrationsFolder: 'drizzle' });
		await seedPlants(db); // like the app on start
		await seedGardenStarter(db);
		const after = await counts();
		for (const t of ['beds', 'seasons', 'plantings', 'tasks', 'shopping_items', 'log_entries', 'push_subscriptions']) {
			expect(after[t], t).toBe(before[t]);
		}
		await readAll(db);
	});
});
