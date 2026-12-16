// Login (spec §2): redirect with ?ziel=, wrong password, logout clears the offline cache.
import { PASSWORD } from './global-setup.ts';
import { expect, test } from './fixtures.ts';

test.use({ storageState: { cookies: [], origins: [] } });

test('ohne Anmeldung → Login, danach zurück zur Seite', async ({ page, consoleErrors }) => {
	await page.goto('/kalender');
	await expect(page).toHaveURL(/\/anmelden\?ziel=%2Fkalender$/);

	await page.getByLabel('Passwort').fill('falsches-passwort');
	await page.getByRole('button', { name: 'Anmelden' }).click();
	await expect(page.getByRole('alert')).toBeVisible();
	consoleErrors.splice(0); // the browser logs the 400 of the wrong password

	await page.getByLabel('Passwort').fill(PASSWORD);
	await page.getByRole('button', { name: 'Anmelden' }).click();
	await expect(page).toHaveURL(/\/kalender$/);
	await expect(page.getByRole('heading', { level: 1, name: /Kalender/ })).toBeVisible();
});

test('Abmelden beendet die Sitzung und leert den Offline-Speicher', async ({ page }) => {
	await page.goto('/anmelden');
	await page.getByLabel('Passwort').fill(PASSWORD);
	await page.getByRole('button', { name: 'Anmelden' }).click();
	await expect(page.getByRole('heading', { level: 1, name: /Übersicht/ })).toBeVisible();
	await page.evaluate(() => navigator.serviceWorker.ready);
	await page.goto('/garten'); // now served through the service worker and stored
	await expect.poll(() => page.evaluate(() => caches.has('pages'))).toBe(true);

	await page.getByRole('button', { name: 'Abmelden' }).click();
	await expect(page).toHaveURL(/\/anmelden$/);
	await expect.poll(() => page.evaluate(() => caches.has('pages'))).toBe(false);
	await page.goto('/garten');
	await expect(page).toHaveURL(/\/anmelden\?ziel=%2Fgarten$/);
});
