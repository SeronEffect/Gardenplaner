// Test database helpers: a snapshot of the freshly started app (migrations + seed + password) is copied
// into schema e2e_snap once; every test starts from it again (resetDb).
import postgres from 'postgres';

export const DATABASE_URL = process.env.E2E_DATABASE_URL ?? 'postgres://garden:ci-only@127.0.0.1:5432/garden';
export const sql = postgres(DATABASE_URL, { max: 1, onnotice: () => {} });

async function tables(): Promise<string[]> {
	const rows = await sql<{ t: string }[]>`select table_name as t from information_schema.tables
		where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`;
	return rows.map((r) => r.t);
}

export async function snapshotDb(): Promise<void> {
	const names = await tables();
	await sql.begin(async (tx) => {
		await tx`drop schema if exists e2e_snap cascade`;
		await tx`create schema e2e_snap`;
		for (const n of names) await tx.unsafe(`create table e2e_snap."${n}" as table public."${n}"`);
	});
}

export async function resetDb(): Promise<void> {
	const names = await tables();
	const list = names.map((n) => `public."${n}"`).join(', ');
	await sql.begin(async (tx) => {
		// Skip FK checks while refilling (the user is superuser in the postgres image)
		await tx`set local session_replication_role = replica`;
		await tx.unsafe(`truncate ${list} restart identity cascade`);
		for (const n of names) await tx.unsafe(`insert into public."${n}" overriding system value select * from e2e_snap."${n}"`);
		// Identity/serial counters continue after the restored rows
		const seqs = await tx<{ t: string; s: string }[]>`select table_name as t, pg_get_serial_sequence('public.' || quote_ident(table_name), 'id') as s
			from information_schema.columns where table_schema = 'public' and column_name = 'id'`;
		for (const { t, s } of seqs.filter((x) => x.s)) {
			await tx.unsafe(`select setval('${s}', coalesce((select max(id) from public."${t}"), 0) + 1, false)`);
		}
	});
}
