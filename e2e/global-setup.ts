import { hashPassword } from '../src/lib/server/auth.ts';
import { snapshotDb, sql } from './db.ts';

export const PASSWORD = process.env.E2E_PASSWORD ?? 'e2e-passwort-123';

export default async function globalSetup() {
	const base = process.env.BASE_URL ?? 'http://localhost:3000';
	// First request runs migrations + seed (hooks.server.ts); wait until the app answers
	for (let i = 0; ; i++) {
		const ok = await fetch(`${base}/anmelden`).then((r) => r.ok, () => false);
		if (ok) break;
		if (i > 60) throw new Error(`App antwortet nicht auf ${base}`);
		await new Promise((r) => setTimeout(r, 1000));
	}
	await fetch(`${base}/`);
	// CI sets the password with the container's own tool (scripts/set-password.ts); local runs get one here
	const [s] = await sql<{ h: string | null }[]>`select password_hash as h from settings where id = 1`;
	if (!s?.h) await sql`update settings set password_hash = ${await hashPassword(PASSWORD)} where id = 1`;
	await snapshotDb();
	await sql.end();
}
