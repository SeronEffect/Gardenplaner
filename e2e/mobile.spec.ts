// Garden mode on the phone (spec §4): tick off a task, enter a harvest, write a note.
import { sql } from './db.ts';
import { TODAY, expect, expectAccessible, test } from './fixtures.ts';
import { openMap, planRow } from './map.ts';

// A row planted on the desktop map first (the phone only views and takes notes)
test.beforeEach(async ({ page, browser, baseURL }) => {
	const ctx = await browser.newContext({ baseURL, viewport: { width: 1400, height: 900 }, hasTouch: false, isMobile: false, storageState: 'e2e/.auth/user.json' });
	const desk = await ctx.newPage();
	await desk.clock.setFixedTime(new Date(`${TODAY}T10:00:00+02:00`));
	await openMap(desk);
	await planRow(desk, 'Salat', 'Beet 1');
	await ctx.close();
	await page.goto('/garten');
});

test('Gartenmodus: Ernte eintragen, Aufgabe erledigen, Notiz speichern', async ({ page }) => {
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Heute · KW 19');
	await expectAccessible(page);

	const task = page.getByRole('listitem').filter({ hasText: 'Salat ernten' });
	await task.getByText('Ernte eintragen').click();
	await task.getByRole('textbox', { name: /Menge/ }).or(task.getByRole('spinbutton', { name: /Menge/ })).fill('2');
	await task.getByRole('button', { name: /Speichern|Eintragen/ }).click();
	await expect(task.getByText('Im Tagebuch gespeichert')).toBeVisible();
	await expect.poll(async () => (await sql`select 1 from log_entries`).length).toBe(1);

	await task.getByRole('button', { name: 'Salat ernten: erledigt' }).click();
	await expect(page.getByText('Erledigt diese Woche')).toBeVisible();

	await page.getByRole('textbox', { name: /Schnecken/ }).fill('Schnecken an den Salaten');
	await page.getByRole('region', { name: 'Notiz' }).getByText('Beet 1', { exact: true }).click();
	await page.getByRole('region', { name: 'Notiz' }).getByRole('button', { name: 'Speichern' }).click();
	await page.getByRole('link', { name: 'Zum Tagebuch' }).click();
	await expect(page.getByText('Schnecken an den Salaten')).toBeVisible();
});

test('Navigation: fünf Tabs, ⋮-Menü und Zurück-Pfeil', async ({ page }) => {
	const h1 = page.getByRole('heading', { level: 1 });
	const tabs = page.getByRole('navigation', { name: 'Hauptnavigation' });
	await expect(tabs.getByRole('link')).toHaveText(['Heute', 'Kalender', 'Beete', 'Pflanzen', 'Tagebuch']);
	await tabs.getByRole('link', { name: 'Kalender' }).click();
	await expect(h1).toHaveText('Kalender · KW 19');
	await expect(tabs.getByRole('link', { name: 'Kalender' })).toHaveAttribute('aria-current', 'page');

	const more = page.getByRole('button', { name: 'Weitere Seiten' });
	const menu = page.getByRole('navigation', { name: 'Weitere Seiten' });
	await more.click();
	await expect(menu.getByRole('link')).toHaveText(['Übersicht', 'Saison', 'Saisonplanung', 'Einkaufsliste']);
	await expect(menu.getByRole('button', { name: 'Abmelden' })).toBeVisible();
	await expectAccessible(page);
	await page.keyboard.press('Escape');
	await expect(menu).toBeHidden();
	await more.click();
	await menu.getByRole('link', { name: 'Einkaufsliste' }).click();
	await expect(h1).toHaveText('Einkaufsliste');
	await expect(menu).toBeHidden();

	await page.goto('/gartenplan/beet/1?jahr=2027');
	await expect(h1).toHaveText('Beet 1');
	await page.getByRole('link', { name: 'Zurück' }).click();
	await expect(page).toHaveURL(/\/gartenplan\?jahr=2027$/);
});

test('Plus-Knopf: Notiz, Ernte und eigene Aufgabe öffnen das passende Formular', async ({ page }) => {
	const add = async (name: string) => {
		await page.getByRole('button', { name: 'Neu eintragen' }).click();
		await page.getByRole('navigation', { name: 'Neu eintragen' }).getByRole('link', { name }).click();
	};
	const title = page.getByRole('textbox', { name: 'Aufgabe' });
	await add('Notiz');
	await expect(page.getByRole('textbox', { name: /Schnecken/ })).toBeFocused();
	await add('Eigene Aufgabe');
	await expect(title).toBeFocused();
	// Every action also works again on the page it belongs to
	await page.getByText('+ Eigene Aufgabe').click();
	await expect(title).toBeHidden();
	await add('Eigene Aufgabe');
	await expect(title).toBeFocused();
	await add('Ernte eintragen');
	await expect(page.getByRole('heading', { name: 'Neuer Eintrag' })).toBeInViewport();
	await page.getByRole('region', { name: 'Neuer Eintrag' }).getByText('Notiz', { exact: true }).click();
	await expect(page.getByRole('textbox', { name: 'Menge' })).toBeHidden();
	await add('Ernte eintragen');
	await expect(page.getByRole('textbox', { name: 'Menge' })).toBeVisible();
});

test('Gartenplan am Handy: nur ansehen, keine Werkzeuge zum Bearbeiten', async ({ page }) => {
	await page.goto('/gartenplan');
	await expect(page.getByRole('group', { name: /Lageplan des Gartens/ })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Beet zeichnen' })).toHaveCount(0);
	await expect(page.getByRole('group', { name: 'Pflanzen für neue Reihen' })).toHaveCount(0);
	await page.getByRole('link', { name: 'Beet Beet 1 öffnen' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Beet 1');
});

test('Zeitachse am Handy: Balken öffnen kein Formular', async ({ page }) => {
	await page.goto('/saison');
	const bar = page.getByRole('img', { name: /^Salat/ }).first();
	await expect(bar).toBeAttached();
	await expect(page.getByRole('table').locator('a.bar')).toHaveCount(0);
});

const pages: [string, string][] = [
	['/', 'Übersicht · KW 19'],
	['/garten', 'Heute · KW 19'],
	['/saison', 'Saison 2027'],
	['/gartenplan', 'Beete'],
	['/gartenplan/beet/1', 'Beet 1'],
	['/gartenplan/beet/1', 'Salat bearbeiten'],
	['/saisonplanung', 'Saisonplanung'],
	['/saisonplanung/einkaufsliste', 'Einkaufsliste'],
	['/kalender', 'Kalender · KW 19'],
	['/pflanzen', 'Pflanzen'],
	['/pflanzen/tomate', 'Tomate'],
	['/tagebuch', 'Tagebuch']
];
test('Jede Seite: ein Titel in der oberen Leiste, barrierefrei, nichts ragt seitlich heraus', async ({ page }) => {
	test.setTimeout(90_000);
	for (const [path, title] of pages) {
		await page.goto(path);
		if (title === 'Salat bearbeiten') await page.getByRole('link', { name: 'Salat bearbeiten' }).click();
		await expect(page.getByRole('heading', { level: 1 }), path).toHaveText([title]);
		await expectAccessible(page);
		expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
	}
});
