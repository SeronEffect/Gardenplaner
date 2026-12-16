// Backup before migrations: only when an existing database gets new migrations.
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { client } from './index.ts';
import { backupBeforeMigrate, pendingMigrations } from './backup.ts';

/** Copy of the migrations folder with one extra (fake) journal entry */
function folderWithNewMigration() {
	const dir = mkdtempSync(join(tmpdir(), 'mig-'));
	cpSync('drizzle', dir, { recursive: true });
	const p = join(dir, 'meta/_journal.json');
	const j = JSON.parse(readFileSync(p, 'utf8'));
	j.entries.push({ idx: j.entries.length, tag: '9999_neu' });
	writeFileSync(p, JSON.stringify(j));
	return dir;
}

describe('pendingMigrations', () => {
	it('is 0 when the database is up to date', async () => {
		expect(await pendingMigrations(client, 'drizzle')).toBe(0);
	});

	it('counts migrations the database has not applied', async () => {
		expect(await pendingMigrations(client, folderWithNewMigration())).toBe(1);
	});
});

describe('backupBeforeMigrate', () => {
	it('does nothing without BACKUP_DIR', async () => {
		expect(await backupBeforeMigrate(client, folderWithNewMigration(), { DATABASE_URL: 'x' })).toBeNull();
	});

	it('does nothing when no migration is pending', async () => {
		expect(await backupBeforeMigrate(client, 'drizzle', { BACKUP_DIR: tmpdir(), DATABASE_URL: 'x' })).toBeNull();
	});

	it('stops the update when the dump fails', async () => {
		const env = { BACKUP_DIR: mkdtempSync(join(tmpdir(), 'bak-')), DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none' };
		await expect(backupBeforeMigrate(client, folderWithNewMigration(), env)).rejects.toThrow();
	});
});
