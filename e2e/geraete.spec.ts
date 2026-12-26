// Pairing the Android app (issue #38): QR code, app token, session, revoking. The phone is played by a request context.
import { request as newRequest, type APIRequestContext } from '@playwright/test';
import { expect, expectAccessible, test } from './fixtures.ts';

const anon = (baseURL?: string, headers = {}) => newRequest.newContext({ baseURL, storageState: { cookies: [], origins: [] }, extraHTTPHeaders: headers });
const garten = (c: APIRequestContext) => c.get('/garten', { maxRedirects: 0 }).then((r) => r.status());

test('Handy per QR-Code koppeln, benutzen und widerrufen', async ({ page, baseURL, consoleErrors }) => {
	await page.goto('/');
	await page.getByRole('link', { name: /Android-App koppeln/ }).click();
	await page.getByLabel(/^Adresse/).fill('http://garten.example.de');
	await page.getByRole('button', { name: 'QR-Code anzeigen' }).click();
	await expect(page.getByRole('alert')).toContainText('https://');
	consoleErrors.splice(0); // the browser logs the 400 of the wrong address

	await page.getByLabel(/^Adresse/).fill('192.168.178.20:3000');
	const answer = page.waitForResponse((r) => r.url().includes('?/code'));
	await page.getByRole('button', { name: 'QR-Code anzeigen' }).click();
	const link = (await (await answer).text()).match(/gardenplaner:\/\/koppeln\?[^"\\]+/)![0];
	const params = new URL(link).searchParams;
	expect(params.get('url')).toBe('http://192.168.178.20:3000');
	await expect(page.getByRole('img', { name: 'QR-Code zum Koppeln' })).toBeVisible();
	await expectAccessible(page);

	const phone = await anon(baseURL);
	expect((await phone.post('/api/koppeln', { data: { name: 'Pixel', code: 'falsch' } })).status()).toBe(403);
	const res = await phone.post('/api/koppeln', { data: { name: 'Pixel', code: params.get('code') } });
	const { token } = await res.json();
	expect(await garten(phone)).toBe(200); // logged in right away
	expect((await phone.post('/api/koppeln', { data: { name: 'Zweites', code: params.get('code') } })).status()).toBe(403); // one time only
	await expect(page.getByText('✓ Pixel ist gekoppelt.')).toBeVisible();

	// Later start of the app: token → session
	const later = await anon(baseURL, { authorization: `Bearer ${token}` });
	expect((await later.post('/api/sitzung', { data: {} })).status()).toBe(204);
	expect(await garten(later)).toBe(200);
	// Data for widget and notifications
	expect(await (await later.get('/api/heute')).json()).toMatchObject({ apiLevel: 2, today: '2027-05-12', tasks: [], frost: [] });

	await page.getByRole('button', { name: 'Pixel widerrufen' }).click();
	await expect(page.getByText('Noch kein Gerät gekoppelt.')).toBeVisible();
	expect((await later.post('/api/sitzung', { data: {} })).status()).toBe(401);
	expect((await later.get('/api/heute')).status()).toBe(401);
	expect(await garten(phone)).toBe(303); // its running session ends too
});

test('Koppeln nach normaler Anmeldung; Abmelden entkoppelt', async ({ request, baseURL }) => {
	const cookies = (await request.storageState()).cookies;
	const phone = await newRequest.newContext({ baseURL, storageState: { cookies, origins: [] } });
	const { token } = await (await phone.post('/api/koppeln', { data: { name: 'Fairphone' } })).json();
	await phone.post('/abmelden', { headers: { origin: baseURL! } });
	const later = await anon(baseURL, { authorization: `Bearer ${token}` });
	expect((await later.post('/api/sitzung', { data: {} })).status()).toBe(401);
});

test('ohne Anmeldung: Version ja, Koppeln und Geräte nein', async ({ baseURL }) => {
	const c = await anon(baseURL);
	expect(await (await c.get('/api/version')).json()).toEqual({ app: 'gardenplaner', apiLevel: 2, minAppLevel: 1 });
	expect((await c.post('/api/koppeln', { data: { name: 'Fremd' } })).status()).toBe(403);
	expect((await c.get('/geraete', { maxRedirects: 0 })).status()).toBe(303);
	// App tokens only open /api, pages need the session
	expect((await c.get('/garten', { maxRedirects: 0, headers: { authorization: 'Bearer x' } })).status()).toBe(303);
});

test('nur für die App dürfen Seiten im HTTP-Speicher liegen (Offline-Lesen ohne HTTPS)', async ({ request }) => {
	const app = { 'user-agent': 'Mozilla/5.0 GardenplanerApp/1' };
	for (const path of ['/garten', '/garten/__data.json']) {
		expect((await request.get(path, { headers: app })).headers()['cache-control'], path).toBe('private, no-cache');
	}
	expect((await request.get('/garten/__data.json')).headers()['cache-control']).toContain('no-store');
});
