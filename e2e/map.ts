import { expect, type Page } from '@playwright/test';

/** Open a map page and wait until its scripts are running (drags before hydration do nothing) */
export async function openMap(page: Page, path = '/gartenplan') {
	await page.goto(path);
	await page.waitForLoadState('networkidle');
}

/** Screen box of a bed on the map */
export async function bedBox(page: Page, name: string) {
	const box = await page.getByRole('link', { name: `Beet ${name} öffnen` }).locator('rect.bed').boundingBox();
	if (!box) throw new Error(`Beet ${name} nicht auf der Karte`);
	return box;
}

/** Mouse drag in small steps (the map ignores moves under 15 cm as a click) */
export async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 10 });
	await page.mouse.up();
}

/** Plant a row with the ruler: pick the species, drag inside the bed (fractions of the bed box) */
export async function planRow(page: Page, species: string, bed: string, from = { x: 0.1, y: 0.2 }, to = { x: 0.7, y: 0.2 }) {
	const chip = page.getByRole('button', { name: species, exact: true });
	// Retry the click until the page is hydrated and the ruler is armed
	await expect(async () => {
		if ((await chip.getAttribute('aria-pressed')) !== 'true') await chip.click();
		await expect(chip).toHaveAttribute('aria-pressed', 'true', { timeout: 500 });
	}).toPass();
	const b = await bedBox(page, bed);
	const saved = page.waitForResponse((r) => r.url().includes('/reiheNeu') && r.request().method() === 'POST');
	await drag(page, { x: b.x + b.width * from.x, y: b.y + b.height * from.y }, { x: b.x + b.width * to.x, y: b.y + b.height * to.y });
	await saved;
	await expect(page.getByRole('status').filter({ hasText: `${species} gesetzt` })).toBeVisible();
}
