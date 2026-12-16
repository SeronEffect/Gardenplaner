// E2E tests (docs/Testplan in the project): run against a running app + Postgres.
// CI: the real Compose stack (docker-compose.yml + docker-compose.e2e.yml). Local: see e2e/README.md.
import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.BASE_URL ?? 'http://localhost:3000';
// Lets a local run use an already installed Chromium (CI installs the matching one)
const executablePath = process.env.PW_CHROMIUM || undefined;

export default defineConfig({
	testDir: 'e2e',
	globalSetup: './e2e/global-setup.ts',
	// One user, one database: tests reset it and must not run at the same time
	workers: 1,
	fullyParallel: false,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	timeout: 30_000,
	reporter: process.env.CI ? [['list'], ['html', { open: 'never' }], ['github']] : [['list']],
	use: {
		baseURL,
		locale: 'de-DE',
		timezoneId: 'Europe/Berlin',
		trace: 'on-first-retry',
		launchOptions: { executablePath }
	},
	projects: [
		{ name: 'setup', testMatch: /auth\.setup\.ts/ },
		{
			name: 'desktop',
			use: { ...devices['Desktop Chrome'], viewport: { width: 1400, height: 900 }, storageState: 'e2e/.auth/user.json' },
			dependencies: ['setup'],
			testIgnore: /mobile\.spec\.ts/
		},
		{
			name: 'mobile',
			use: { ...devices['Pixel 7'], storageState: 'e2e/.auth/user.json' },
			dependencies: ['setup'],
			testMatch: /mobile\.spec\.ts/
		}
	]
});
