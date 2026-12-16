// Every main page: answers, has its heading, passes axe and keeps its structure (aria snapshot).
import { expect, expectAccessible, test } from './fixtures.ts';

const pages: [string, RegExp][] = [
	['/', /Übersicht · KW 19/],
	['/garten', /Garten · KW 19/],
	['/saison', /Saison 2027/],
	['/gartenplan', /Gartenplan/],
	['/gartenplan/beet/1', /Gartenplan/],
	['/saisonplanung', /Saisonplanung/],
	['/saisonplanung/einkaufsliste', /Einkaufsliste|Saisonplanung/],
	['/kalender', /KW 19/],
	['/pflanzen', /Pflanzen/],
	['/pflanzen/tomate', /Pflanzen/],
	['/tagebuch', /Tagebuch/]
];

for (const [path, h1] of pages) {
	test(`Seite ${path}`, async ({ page }) => {
		const res = await page.goto(path);
		expect(res?.status()).toBe(200);
		await expect(page.getByRole('heading', { level: 1 }).first()).toHaveText(h1);
		await expectAccessible(page);
		await expect(page.locator('main')).toMatchAriaSnapshot({ name: `${path === '/' ? 'start' : path.slice(1).replaceAll('/', '-')}.aria.yml` });
	});
}

test('unbekannte Seite zeigt 404', async ({ page, consoleErrors }) => {
	const res = await page.goto('/gibt-es-nicht');
	expect(res?.status()).toBe(404);
	consoleErrors.splice(0); // the browser logs the 404 itself
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
