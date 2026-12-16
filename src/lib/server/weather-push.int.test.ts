// Frost warning with a stubbed Open-Meteo, Web Push with a stubbed push service.
import { eq } from 'drizzle-orm';
import webpush from 'web-push';
import { createECDH, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FROST_DAYS } from '../rules/frost.ts';
import { addDaysIso } from '../rules/weeks.ts';
import { db } from './db/index.ts';
import * as t from './db/schema.ts';
import { savePlanting } from './garden.ts';
import { pushTick, sendToAll, subscribe, tasksMessage } from './push.ts';
import { resetGarden, row, stubServer } from './test/helpers.ts';
import { frostWarningOrThrow, getFrostWarning } from './weather.ts';

const TODAY = '2027-05-12';
let meteoUp = true;
const meteo = await stubServer((req) => {
	if (!meteoUp) return { status: 503 };
	const days = Array.from({ length: FROST_DAYS + 1 }, (_, i) => addDaysIso(TODAY, i));
	const lows = days.map((_, i) => (i === 2 ? -1.5 : 9));
	return { status: 200, json: { daily: { time: days, temperature_2m_min: lows } } };
});
const pushGone = new Set<string>();
const push = await stubServer((req) => ({ status: pushGone.has(req.url ?? '') ? 410 : 201 }), { https: true });
// The push stub has a self-signed certificate (test process only)
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

/** A valid browser-like subscription (P-256 key + auth secret) pointing at the push stub */
function fakeSubscription(path: string) {
	const ecdh = createECDH('prime256v1');
	ecdh.generateKeys();
	return { endpoint: `${push.url}${path}`, p256dh: ecdh.getPublicKey().toString('base64url'), auth: randomBytes(16).toString('base64url') };
}

beforeAll(() => {
	process.env.OPEN_METEO_URL = meteo.url;
});
afterAll(async () => {
	await meteo.close();
	await push.close();
});
beforeEach(async () => {
	await resetGarden();
	push.calls.length = 0;
	pushGone.clear();
});

describe('Frostwarnung', () => {
	it('warnt für frostempfindliche Kulturen im Beet, nicht für robuste', async () => {
		const tomate = await savePlanting(null, await row('tomate', { startDate: '2027-05-10', endDate: '2027-09-30' }));
		expect(tomate.ok).toBe(true);
		const w = await frostWarningOrThrow(TODAY);
		expect(w?.crops).toEqual(['Tomate (Beet 1)']);
		expect(w?.lowestC).toBe(-1.5);
		expect(meteo.calls.at(-1)?.url).toContain('/v1/forecast?');
	});

	it('ohne Kulturen draußen keine Warnung', async () => {
		expect(await frostWarningOrThrow(TODAY)).toBeNull();
	});

	it('Wetterdienst nicht erreichbar: Seite bekommt keine Warnung statt eines Fehlers', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(Date.now() + 2 * 3600_000); // past the 1 h forecast cache
		meteoUp = false;
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await savePlanting(null, await row('tomate', { startDate: '2027-05-10', endDate: '2027-09-30' }));
		expect(await getFrostWarning(TODAY)).toBeNull();
		expect(warn).toHaveBeenCalled();
		meteoUp = true;
		warn.mockRestore();
		vi.useRealTimers();
	});
});

describe('Push', () => {
	it('sendet an jedes Abo mit VAPID-Signatur; abgelaufene Abos (410) werden entfernt', async () => {
		const a = fakeSubscription('/sub/a');
		const b = fakeSubscription('/sub/b');
		await subscribe(a);
		await subscribe(b);
		pushGone.add('/sub/b');

		const sent = await sendToAll({ title: 'Test', body: 'Hallo', url: '/garten', tag: 'test' });
		expect(sent).toBe(1);
		expect(push.calls.map((c) => c.url).sort()).toEqual(['/sub/a', '/sub/b']);
		const call = push.calls.find((c) => c.url === '/sub/a')!;
		expect(call.headers.authorization).toMatch(/^vapid t=.+, k=.+/);
		expect(call.headers['content-encoding']).toBe('aes128gcm');
		const left = await db.select().from(t.pushSubscriptions);
		expect(left.map((s) => s.endpoint)).toEqual([a.endpoint]);
	});

	it('Tagesnachricht nennt die Aufgaben von heute', async () => {
		const { id } = (await savePlanting(null, await row('salat'))) as { id: number };
		const [task] = await db.select().from(t.tasks).where(eq(t.tasks.plantingId, id));
		await db.update(t.tasks).set({ dueStart: TODAY }).where(eq(t.tasks.id, task.id));
		const msg = await tasksMessage(TODAY);
		expect(msg?.title).toMatch(/^1 Aufgabe heute/);
		expect(msg?.body).toContain(task.titleDe);
	});

	it('pushTick schickt die Aufgaben nur einmal am Tag', async () => {
		vi.stubEnv('GARDEN_TODAY', TODAY);
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2027-05-12T08:00:00+02:00')); // after 7:00, before the 17:00 frost push
		const { id } = (await savePlanting(null, await row('salat'))) as { id: number };
		await db.update(t.tasks).set({ dueStart: TODAY }).where(eq(t.tasks.plantingId, id));
		await subscribe(fakeSubscription('/sub/a'));
		await pushTick();
		await pushTick();
		expect(push.calls.length).toBe(1);
		const [s] = await db.select().from(t.settings).where(eq(t.settings.id, 1));
		expect(s.pushTasksSent).toBe(TODAY);
		vi.useRealTimers();
		vi.unstubAllEnvs();
	});
});

// VAPID keys exist once per database and are reused
it('VAPID-Schlüssel werden einmal erzeugt und gespeichert', async () => {
	const spy = vi.spyOn(webpush, 'generateVAPIDKeys');
	await sendToAll({ title: 'x', body: 'x', url: '/', tag: 'x' });
	const [s] = await db.select().from(t.settings).where(eq(t.settings.id, 1));
	expect(s.vapidPublicKey).toBeTruthy();
	expect(spy.mock.calls.length).toBeLessThanOrEqual(1);
});
