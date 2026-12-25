// Garden map with the mouse (docs/Gartenplan-per-Maus.md): move, keys, undo, draw bed, ruler rows.
import { sql } from './db.ts';
import { expect, test } from './fixtures.ts';
import { bedBox, drag, openMap, planRow } from './map.ts';

const bed = async (name: string) => (await sql<{ x: number; y: number }[]>`select x_cm as x, y_cm as y from beds where name = ${name}`)[0];

test('Beet verschieben, rückgängig, wiederholen – bleibt nach Neuladen', async ({ page }) => {
	await openMap(page);
	const before = await bed('Beet 2');
	const b = await bedBox(page, 'Beet 2');
	const pxPerCm = b.width / 400;
	const saved = () => page.waitForResponse((r) => r.url().includes('/beetLage'));
	let s = saved();
	await drag(page, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, { x: b.x + b.width / 2, y: b.y + b.height / 2 + 100 * pxPerCm });
	await s;
	await expect.poll(async () => (await bed('Beet 2')).y).toBeGreaterThan(before.y);
	const moved = await bed('Beet 2');

	s = saved();
	await page.getByRole('button', { name: '↶ Rückgängig' }).click();
	await s;
	await expect.poll(async () => (await bed('Beet 2')).y).toBe(before.y);
	s = saved();
	await page.getByRole('button', { name: '↷ Wiederholen' }).click();
	await s;
	await expect.poll(async () => (await bed('Beet 2')).y).toBe(moved.y);

	await page.reload();
	await expect(page.getByRole('link', { name: 'Beet Beet 2 öffnen' })).toBeVisible();
	expect(await bed('Beet 2')).toEqual(moved);
});

test('Beet mit Pfeiltaste verschieben', async ({ page }) => {
	await openMap(page, '/gartenplan/beet/1');
	const before = await bed('Beet 1');
	await page.getByRole('link', { name: 'Beet Beet 1 öffnen' }).focus();
	await page.keyboard.press('ArrowDown');
	await expect.poll(async () => (await bed('Beet 1')).y).toBe(before.y + 10);
});

test('Beet zeichnen legt neues Beet an', async ({ page }) => {
	await openMap(page);
	const gh = await bedBox(page, 'Gewächshaus'); // x 1000–1300 cm, y 150–350 cm
	const px = gh.width / 300;
	await page.getByRole('button', { name: 'Beet zeichnen' }).click();
	await drag(page, { x: gh.x + 10 * px, y: gh.y + gh.height + 60 * px }, { x: gh.x + 210 * px, y: gh.y + gh.height + 180 * px });
	await expect(page).toHaveURL(/\/gartenplan\/beet\/6\b.*neu/);
	await expect(page.getByRole('heading', { level: 2, name: 'Beet 6' })).toBeVisible();
	expect(await bed('Beet 6')).toBeTruthy();
});

test('Reihe mit dem Lineal: erscheint im Beet, in der Zeitachse und erzeugt Aufgaben', async ({ page }) => {
	await openMap(page);
	await planRow(page, 'Salat', 'Beet 1');
	await expect(page.getByRole('link', { name: /^Beet 1 .*Salat/ })).toBeVisible();

	const rows = async () => (await sql<{ n: number }[]>`select count(*)::int as n from plantings`)[0].n;
	expect(await rows()).toBe(1);
	await page.getByRole('button', { name: '↶ Rückgängig' }).click();
	await expect.poll(rows).toBe(0);
	await page.getByRole('button', { name: '↷ Wiederholen' }).click();
	await expect.poll(rows).toBe(1);
	const [t] = await sql<{ n: number }[]>`select count(*)::int as n from tasks`;
	expect(t.n).toBeGreaterThan(0);

	await page.goto('/saison?jahr=2027');
	await expect(page.getByRole('main').getByText('Salat').first()).toBeVisible();
});

test('Markierte Fläche wird vollständig belegt, Nachbarkultur schließt lückenlos an', async ({ page }) => {
	await openMap(page);
	// Spacing 60 × 30 cm does not divide 4 × 2 m evenly – the area must not be rounded to rows or plants
	await planRow(page, 'Kartoffel', 'Beet 2', { x: 0.02, y: 0.02 }, { x: 0.98, y: 0.5 });
	await planRow(page, 'Salat', 'Beet 2', { x: 0.02, y: 0.5 }, { x: 0.98, y: 0.98 });
	const areas = await sql`select start_cm, length_cm, offset_cm, width_cm from plantings order by offset_cm`;
	expect(areas.map((a) => ({ ...a }))).toEqual([
		{ start_cm: 0, length_cm: 400, offset_cm: 0, width_cm: 200 },
		{ start_cm: 0, length_cm: 400, offset_cm: 200, width_cm: 200 }
	]);
	const bedRect = await bedBox(page, 'Beet 2');
	const [first, second] = await Promise.all(
		[0, 1].map((n) => page.getByRole('link', { name: 'Beet Beet 2 öffnen' }).locator('rect.rowbox').nth(n).boundingBox())
	);
	expect(first!.height + second!.height).toBeCloseTo(bedRect.height, -1);
});
