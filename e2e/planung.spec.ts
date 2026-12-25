// Planning flows: edit a row, season suggestions, shopping list, calendar with own task, diary.
import { sql } from './db.ts';
import { expect, test } from './fixtures.ts';
import { openMap, planRow } from './map.ts';

const count = async (table: string) => (await sql.unsafe<{ n: number }[]>(`select count(*)::int as n from ${table}`))[0].n;

test.beforeEach(async ({ page }) => {
	await openMap(page);
	await planRow(page, 'Salat', 'Beet 1');
});

test('Reihe bearbeiten: Status und Länge speichern', async ({ page }) => {
	await page.goto('/gartenplan/beet/1');
	await page.getByRole('link', { name: 'Salat bearbeiten' }).click();
	await expect(page.getByRole('heading', { name: 'Salat bearbeiten' })).toBeVisible();
	await page.getByText('wächst', { exact: true }).click();
	await page.getByRole('spinbutton', { name: 'Länge (cm)' }).fill('200');
	await page.getByRole('button', { name: 'Reihe speichern' }).click();
	await expect(page).toHaveURL(/\/gartenplan\/beet\/1\b/);
	const row = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Salat bearbeiten' }) });
	await expect(row).toContainText('2,0 m');
	await expect(row).toContainText('wächst');
});

test('Saisonplanung: Vorschlag übernehmen, Einkaufsliste abhaken und ergänzen', async ({ page }) => {
	await page.goto('/saisonplanung');
	await page.getByRole('button', { name: 'Übernehmen' }).first().click();
	await expect.poll(() => count('plantings')).toBe(2);

	await page.goto('/saisonplanung/einkaufsliste');
	const salat = page.getByRole('checkbox', { name: 'Salat' });
	await salat.check();
	await expect.poll(async () => (await sql`select 1 from shopping_items where bought`).length).toBeGreaterThan(0);
	await page.reload();
	await expect(salat).toBeChecked();

	await page.getByRole('textbox', { name: 'Was' }).fill('Tomatenstäbe');
	await page.getByRole('textbox', { name: 'Menge' }).fill('6');
	await page.getByRole('button', { name: 'Hinzufügen' }).click();
	await expect(page.getByRole('checkbox', { name: /Tomatenstäbe/ })).toBeVisible();
});

test('Kalender: Wochen blättern, eigene Aufgabe anlegen und erledigen', async ({ page }) => {
	await page.goto('/kalender');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(/KW 19/);
	await page.getByRole('link', { name: 'Nächste Woche' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(/KW 20/);
	await page.getByRole('link', { name: 'Heute' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(/KW 19/);

	await page.getByText('+ Eigene Aufgabe').click();
	await page.getByLabel('Aufgabe', { exact: false }).first().fill('Kompost umsetzen');
	await page.getByRole('button', { name: 'Aufgabe anlegen' }).click();
	const done = page.getByRole('button', { name: 'Kompost umsetzen: erledigt' });
	await expect(done).toBeVisible();
	await done.click();
	await expect.poll(async () => (await sql`select done_at from tasks where title_de = 'Kompost umsetzen'`)[0]?.done_at ?? null).not.toBeNull();
});

test('Übersicht zeigt Erntereifes aus dem Plan, ohne es als offene Aufgabe zu zählen', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('region', { name: 'Erntereif' }).getByText('Salat ernten')).toBeVisible();
	// bug-fix-005: the count must match the list, which leaves harvest out
	await expect(page.getByRole('heading', { level: 2, name: /^Aufgaben KW 19/ })).toHaveText(/· 0 offen/);
	await expect(page.getByText('Diese Woche steht nichts an.')).toBeVisible();
});

test('Tagebuch: „Menge“ ragt nicht unter die Einheit', async ({ page }) => {
	await page.goto('/tagebuch');
	const menge = await page.getByLabel('Menge').boundingBox();
	const einheit = await page.getByText('kg', { exact: true }).boundingBox();
	expect(menge!.x + menge!.width).toBeLessThanOrEqual(einheit!.x);
});
