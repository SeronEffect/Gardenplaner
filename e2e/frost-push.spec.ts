// Frost warning with the Open-Meteo stub (e2e/stubs, frost night 14.05.) and the push subscription API.
import { request as newRequest } from '@playwright/test';
import { sql } from './db.ts';
import { expect, test } from './fixtures.ts';
import { openMap, planRow } from './map.ts';

test('Frostwarnung für Tomaten im Beet auf Übersicht und im Gartenmodus', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('alert')).toHaveCount(0); // nothing tender planted yet

	await openMap(page);
	await planRow(page, 'Tomate', 'Beet 1');
	// planted out before the frost night
	await page.goto('/gartenplan/beet/1');
	await page.getByRole('link', { name: 'Tomate bearbeiten' }).click();
	await page.getByRole('textbox', { name: 'Im Beet ab' }).fill('2027-05-10');
	await page.getByRole('button', { name: 'Reihe speichern' }).click();
	await expect(page).toHaveURL(/\/gartenplan\/beet\/1\b/);

	for (const path of ['/', '/garten']) {
		await page.goto(path);
		const alert = page.getByRole('alert').filter({ hasText: 'Frostgefahr' });
		await expect(alert).toContainText('−1 °C') // −1.5 rounded;
		await expect(alert).toContainText('14.05.');
		await expect(alert).toContainText('Tomate (Beet 1)');
	}
});

test('Push-Abo: Schlüssel holen, anmelden, prüfen, abmelden', async ({ request }) => {
	const key = await request.get('/api/push');
	expect(key.ok()).toBe(true);
	expect((await key.json()).publicKey).toMatch(/^[A-Za-z0-9_-]{80,}$/);

	const bad = await request.post('/api/push', { data: { endpoint: 'http://unsicher.example/x', keys: { p256dh: 'a', auth: 'b' } } });
	expect(bad.status()).toBe(400);

	const sub = { endpoint: 'https://push.example.org/sub/e2e', keys: { p256dh: 'BKey', auth: 'Auth' } };
	expect((await request.post('/api/push', { data: sub })).status()).toBe(204);
	expect(await sql`select endpoint from push_subscriptions`).toEqual([{ endpoint: sub.endpoint }]);
	expect((await request.delete('/api/push', { data: { endpoint: sub.endpoint } })).status()).toBe(204);
	expect(await sql`select endpoint from push_subscriptions`).toEqual([]);
});

test('Push-API nur mit Anmeldung', async ({ baseURL }) => {
	const anon = await newRequest.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
	const res = await anon.post('/api/push', { data: {}, maxRedirects: 0 });
	expect(res.status(), await res.text()).toBe(303);
	expect(res.headers().location).toMatch(/^\/anmelden/);
	await anon.dispose();
});
