// PWA & offline (spec §11): manifest, service worker, readable offline, offline fallback page.
import { expect, test } from './fixtures.ts';

test('Manifest: installierbar als „Garten“, Start im Gartenmodus', async ({ request }) => {
	const res = await request.get('/manifest.webmanifest');
	expect(res.ok()).toBe(true);
	const m = await res.json();
	expect(m).toMatchObject({ short_name: expect.any(String), start_url: expect.stringContaining('/garten'), display: expect.stringMatching(/standalone|fullscreen/) });
	expect(m.icons.some((i: { sizes: string }) => i.sizes.includes('512'))).toBe(true);
});

test('offline: gesehene Seite bleibt lesbar, neue Seite zeigt Ersatzseite', async ({ page, context, consoleErrors }) => {
	await page.goto('/');
	await page.evaluate(() => navigator.serviceWorker.ready);
	await page.goto('/garten');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Garten/);
	await expect.poll(() => page.evaluate(async () => !!(await (await caches.open('pages')).match('/garten')))).toBe(true);

	await context.setOffline(true);
	await page.reload();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Garten · KW 19/);

	await page.goto('/tagebuch?nie-gesehen=1');
	await expect(page.getByRole('heading', { name: 'Offline' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Zum Gartenmodus' })).toBeVisible();
	await context.setOffline(false);
	consoleErrors.splice(0); // failed requests while offline are expected
});
