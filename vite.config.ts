/// <reference types="vitest/config" />
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Origin is decided per request at runtime by scripts/serve.ts (one image for every server)
			adapter: adapter()
		})
	],
	test: {
		projects: [
			{ extends: true, test: { name: 'unit', include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'], exclude: ['**/*.int.test.ts'] } },
			// Against a real Postgres (TEST_DATABASE_URL, wiped on start): `pnpm test:int`
			{
				extends: true,
				test: {
					name: 'integration',
					include: ['src/**/*.int.test.ts'],
					globalSetup: ['src/lib/server/test/global-setup.ts'],
					env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? '' },
					fileParallelism: false
				}
			}
		]
	}
});
