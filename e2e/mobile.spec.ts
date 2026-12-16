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
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Garten · KW 19/);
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

test('Gartenplan am Handy: nur ansehen, keine Werkzeuge zum Bearbeiten', async ({ page }) => {
	await page.goto('/gartenplan');
	await expect(page.getByRole('link', { name: 'Beet Beet 1 öffnen' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Beet zeichnen' })).toBeHidden();
	await expect(page.getByRole('group', { name: 'Pflanzen für neue Reihen' })).toBeHidden();
});
