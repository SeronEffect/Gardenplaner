// Every test: fresh database (before and after), fixed date (server: GARDEN_TODAY, browser: clock), no console errors.
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';
import { resetDb } from './db.ts';

export const TODAY = process.env.GARDEN_TODAY ?? '2027-05-12';

export const test = base.extend<{ consoleErrors: string[] }>({
	consoleErrors: [
		async ({ page }, use) => {
			await resetDb();
			await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00+02:00`));
			const errors: string[] = [];
			page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
			page.on('pageerror', (e) => errors.push(e.message));
			await use(errors);
			await resetDb(); // leave the snapshot state behind, so the next run's snapshot is clean too
			expect(errors, 'Fehler in der Browser-Konsole').toEqual([]);
		},
		{ auto: true }
	]
});
export { expect };

/** axe: fail on serious and critical problems (WCAG 2.1 A/AA) */
export async function expectAccessible(page: Page) {
	const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
	const bad = violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')})`);
	expect(bad, 'Accessibility (axe)').toEqual([]);
}
