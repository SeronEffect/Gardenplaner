// Backup before migrations (self-hosting): when an update brings new migrations and the database
// already holds data, `pg_dump` writes a copy to BACKUP_DIR first. Without BACKUP_DIR (local dev,
// tests) nothing happens. If the dump fails, the migration does not run (no update without a backup).
import { execFile } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { Sql } from 'postgres';

/** Number of migrations in the folder that the database has not applied yet; 0 for an empty database */
export async function pendingMigrations(sql: Sql, folder: string): Promise<number> {
	const journal = JSON.parse(await readFile(join(folder, 'meta/_journal.json'), 'utf8')) as { entries: unknown[] };
	const [{ exists }] = await sql<{ exists: boolean }[]>`select to_regclass('drizzle.__drizzle_migrations') is not null as exists`;
	if (!exists) return 0; // fresh database: nothing to back up
	const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from drizzle.__drizzle_migrations`;
	return Math.max(0, journal.entries.length - n);
}

export const backupFileName = (now: Date) => `vor-update-${now.toISOString().slice(0, 19).replace(/[:T]/g, '-')}.dump`;

export async function backupBeforeMigrate(sql: Sql, folder: string, env = process.env): Promise<string | null> {
	const dir = env.BACKUP_DIR;
	const url = env.DATABASE_URL;
	if (!dir || !url) return null;
	const pending = await pendingMigrations(sql, folder);
	if (pending === 0) return null;
	await mkdir(dir, { recursive: true });
	const file = join(dir, backupFileName(new Date()));
	await promisify(execFile)('pg_dump', ['--format=custom', `--file=${file}`, `--dbname=${url}`]);
	console.log(`[gardenplaner] ${pending} neue Migration(en): Sicherung vorher in ${file}`);
	return file;
}
