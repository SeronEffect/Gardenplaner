// Helpers for *.int.test.ts (real database, see global-setup.ts)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type RequestListener } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { eq } from 'drizzle-orm';
import { client, db } from '../db/index.ts';
import * as t from '../db/schema.ts';
import type { PlantingInput } from '../garden.ts';

/** Remove everything the user creates; plant data, beds and seasons stay as seeded */
export async function resetGarden() {
	await client`truncate plantings, succession_series, tasks, shopping_items, log_entries, push_subscriptions, paired_devices restart identity cascade`;
	await client`update settings set push_tasks_sent = null, push_frost_sent = null where id = 1`;
}

export async function ids(speciesSlug: string, bedName = 'Beet 1', year = 2027) {
	const [sp] = await db.select().from(t.species).where(eq(t.species.slug, speciesSlug));
	const [bed] = await db.select().from(t.beds).where(eq(t.beds.name, bedName));
	const [season] = await db.select().from(t.seasons).where(eq(t.seasons.year, year));
	const routes = await db.select().from(t.cultureRoutes).where(eq(t.cultureRoutes.speciesId, sp.id));
	const route = routes.find((r) => r.isDefault) ?? routes[0];
	return { sp, bed, season, route };
}

/** A whole row with dates from the default culture route (like the ruler on the map) */
export async function row(speciesSlug: string, over: Partial<PlantingInput> = {}): Promise<PlantingInput> {
	const { sp, bed, season, route } = await ids(speciesSlug);
	return {
		seasonId: season.id,
		bedId: bed.id,
		speciesId: sp.id,
		routeId: route?.id ?? null,
		offsetCm: 0,
		widthCm: 30,
		quantityMode: 'FULL_ROW',
		count: null,
		startDate: null,
		endDate: null,
		sourcing: 'SEED',
		status: 'PLANNED',
		notesDe: null,
		...over
	};
}

/** Self-signed certificate for 127.0.0.1 (web-push only speaks HTTPS) */
function selfSigned() {
	const dir = mkdtempSync(join(tmpdir(), 'stub-tls-'));
	execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=127.0.0.1',
		'-keyout', join(dir, 'key.pem'), '-out', join(dir, 'cert.pem')], { stdio: 'ignore' });
	return { key: readFileSync(join(dir, 'key.pem')), cert: readFileSync(join(dir, 'cert.pem')) };
}

/** Small HTTP(S) stub; `handler` answers, every request is recorded */
export async function stubServer(handler: (req: IncomingMessage, body: Buffer) => { status: number; json?: unknown }, opts: { https?: boolean } = {}) {
	const calls: { method: string; url: string; headers: IncomingMessage['headers']; body: Buffer }[] = [];
	const listener: RequestListener = (req, res) => {
		const chunks: Buffer[] = [];
		req.on('data', (c) => chunks.push(c));
		req.on('end', () => {
			const body = Buffer.concat(chunks);
			calls.push({ method: req.method ?? '', url: req.url ?? '', headers: req.headers, body });
			const r = handler(req, body);
			res.writeHead(r.status, { 'content-type': 'application/json' });
			res.end(r.json === undefined ? '' : JSON.stringify(r.json));
		});
	};
	const server = opts.https ? createHttpsServer(selfSigned(), listener) : createServer(listener);
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
	const url = `${opts.https ? 'https' : 'http'}://127.0.0.1:${(server.address() as AddressInfo).port}`;
	return { url, calls, close: () => new Promise<void>((r) => server.close(() => r())) };
}
