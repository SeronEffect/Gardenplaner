// Self-hosting: first-run setup (password, location, card pack) and import of an own plant pack.
import { sql } from './db.ts';
import { expect, expectAccessible, test } from './fixtures.ts';

test.describe('Ersteinrichtung', () => {
	test.use({ storageState: { cookies: [], origins: [] } });

	test('ohne Passwort führt jede Seite zur Einrichtung, danach ist man angemeldet', async ({ page, consoleErrors }) => {
		await sql`update settings set password_hash = null, lat = null, lon = null where id = 1`;
		await page.goto('/kalender');
		await expect(page).toHaveURL(/\/einrichtung$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Gardenplaner einrichten' })).toBeVisible();
		await expectAccessible(page);

		await page.getByLabel('Neues Passwort').fill('mein-garten-2027');
		await page.getByLabel('Wiederholen').fill('mein-garten-2028');
		await page.getByText('Oder Koordinaten eingeben').click();
		await page.getByLabel('Breite').fill('52,27');
		await page.getByLabel('Länge').fill('10,52');
		await page.getByRole('button', { name: 'Einrichten und starten' }).click();
		await expect(page.getByRole('alert')).toHaveText(/stimmen nicht überein/);
		consoleErrors.splice(0); // the browser logs the 400

		await page.getByLabel('Neues Passwort').fill('mein-garten-2027');
		await page.getByLabel('Wiederholen').fill('mein-garten-2027');
		await page.getByRole('checkbox', { name: /Kartenpaket/ }).uncheck();
		await page.getByRole('button', { name: 'Einrichten und starten' }).click();
		await expect(page.getByRole('heading', { level: 1, name: /Übersicht/ })).toBeVisible();

		const [s] = await sql`select lat, lon, plant_pack, password_hash is not null as pw from settings where id = 1`;
		expect(s).toMatchObject({ lat: 52.27, lon: 10.52, plant_pack: false, pw: true });
		const [{ n }] = await sql`select count(*)::int as n from species`;
		expect(n).toBe(0);

		// Setup is done: the page is gone
		await page.goto('/einrichtung');
		await expect(page).toHaveURL(/\/$/);
	});
});

test('eigenes Pflanzenpaket importieren', async ({ page, consoleErrors }) => {
	const pack = {
		format: 1,
		name: 'Testpaket',
		families: [{ slug: 'test-familie', nameDe: 'Testfamilie', nameLat: 'Testaceae', rotationPauseYears: 2 }],
		species: [
			{
				slug: 'test-melde',
				nameDe: 'Gartenmelde (Test)',
				nameLat: 'Atriplex hortensis',
				family: 'test-familie',
				feedingType: 'MEDIUM',
				lifecycle: 'ANNUAL',
				wikiTitle: 'Gartenmelde',
				sourceRef: 'Praxis',
				routes: [
					{
						slug: 'direktsaat',
						nameDe: 'Direktsaat',
						isDefault: true,
						steps: [
							{ type: 'DIRECT_SOW', location: 'BED', anchor: 'LAST_FROST', offsetStartDays: -45, offsetEndDays: 0, labelDe: 'Melde säen', sourceRef: 'Praxis', isPlantingStart: true }
						]
					}
				]
			}
		],
		companions: []
	};
	await page.goto('/pflanzen');
	const file = page.getByLabel('Pflanzenpaket (.json)');

	await file.setInputFiles({ name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from('{"format":1}') });
	await page.getByRole('button', { name: 'Importieren' }).click();
	await expect(page.getByRole('alert')).toHaveText(/ungültig/);
	consoleErrors.splice(0);

	await file.setInputFiles({ name: 'melde.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(pack)) });
	await page.getByRole('button', { name: 'Importieren' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'importiert' })).toHaveText('1 Pflanze(n) aus „Testpaket“ importiert.');
	await page.goto('/pflanzen/test-melde');
	await expect(page.getByRole('article', { name: 'Gartenmelde (Test)' })).toBeVisible();
});

test('Standort nachträglich ändern', async ({ page, consoleErrors }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');
	await page.getByText('Standort ändern').click();
	await page.getByText('Oder Koordinaten eingeben').click();
	await page.getByLabel('Breite').fill('95');
	await page.getByLabel('Länge').fill('9,99');
	await page.getByRole('button', { name: 'Standort speichern' }).click();
	await expect(page.getByRole('alert').filter({ hasText: 'als Zahlen angeben' })).toBeVisible();
	consoleErrors.splice(0); // the browser logs the 400

	await page.getByLabel('Breite').fill('53,55');
	await page.getByRole('button', { name: 'Standort speichern' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Standort gespeichert' })).toBeVisible();
	const [s] = await sql`select lat, lon from settings where id = 1`;
	expect(s).toMatchObject({ lat: 53.55, lon: 9.99 });
});
