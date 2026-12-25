// Pairing the Android app: a one-time code (QR code) is exchanged for an app token.
import { createHash, randomBytes } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { db } from './db/index.ts';
import * as t from './db/schema.ts';

export const CODE_MINUTES = 10;

// shortcut: only the newest code, in memory (a restart voids it), move to the DB if the app ever runs as several processes
let pending: { code: string; expires: number } | null = null;

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export function newPairingCode(now = Date.now()): string {
	pending = { code: randomBytes(16).toString('base64url'), expires: now + CODE_MINUTES * 60_000 };
	return pending.code;
}

/** True once for the current code. 128 random bits, so guessing needs no throttle. */
export function redeemPairingCode(code: string, now = Date.now()): boolean {
	if (!pending || pending.expires < now || sha256(pending.code) !== sha256(code)) return false;
	pending = null;
	return true;
}

export async function addDevice(name: string): Promise<{ id: number; token: string }> {
	const token = randomBytes(32).toString('base64url');
	const [d] = await db.insert(t.pairedDevices).values({ name, tokenHash: sha256(token) }).returning({ id: t.pairedDevices.id });
	return { id: d.id, token };
}

/** Device of an app token (null = unknown or revoked); notes the time of use */
export async function deviceForToken(token: string): Promise<number | null> {
	const [d] = await db
		.update(t.pairedDevices)
		.set({ lastUsedAt: new Date() })
		.where(eq(t.pairedDevices.tokenHash, sha256(token)))
		.returning({ id: t.pairedDevices.id });
	return d?.id ?? null;
}

export async function deviceExists(id: number): Promise<boolean> {
	return (await db.$count(t.pairedDevices, eq(t.pairedDevices.id, id))) > 0;
}

export function listDevices() {
	const { id, name, createdAt, lastUsedAt } = t.pairedDevices;
	return db.select({ id, name, createdAt, lastUsedAt }).from(t.pairedDevices).orderBy(desc(lastUsedAt));
}

export async function revokeDevice(id: number): Promise<void> {
	await db.delete(t.pairedDevices).where(eq(t.pairedDevices.id, id));
}

/** Key of the session cookie; only called behind the login check, where a password is set */
export async function passwordHash(): Promise<string> {
	const [s] = await db.select({ hash: t.settings.passwordHash }).from(t.settings).where(eq(t.settings.id, 1));
	if (!s?.hash) throw new Error('no password set');
	return s.hash;
}
