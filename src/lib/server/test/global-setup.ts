// Integration tests: fresh schema in TEST_DATABASE_URL, migrations + plant data + starter garden.
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import * as schema from '../db/schema.ts';
import { seedPlants } from '../db/seed.ts';
import { seedGardenStarter } from '../db/starter.ts';

export default async function setup() {
	const url = process.env.TEST_DATABASE_URL;
	if (!url) throw new Error('TEST_DATABASE_URL fehlt (eigene Test-Datenbank, wird geleert!)');
	const client = postgres(url, { max: 1, onnotice: () => {} });
	await client`drop schema if exists public cascade`;
	await client`drop schema if exists drizzle cascade`;
	await client`create schema public`;
	const db = drizzle(client, { schema });
	await migrate(db, { migrationsFolder: 'drizzle' });
	await seedPlants(db);
	await seedGardenStarter(db, '2027-05-12'); // seasons 2026 + 2027, as the tests expect
	await client.end();
}
