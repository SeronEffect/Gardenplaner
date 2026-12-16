import { expect, test as setup } from '@playwright/test';
import { PASSWORD } from './global-setup.ts';

setup('anmelden', async ({ page }) => {
	await page.goto('/anmelden');
	await page.getByLabel('Passwort').fill(PASSWORD);
	await page.getByRole('button', { name: 'Anmelden' }).click();
	await expect(page.getByRole('heading', { level: 1, name: /Übersicht/ })).toBeVisible();
	await page.context().storageState({ path: 'e2e/.auth/user.json' });
});
