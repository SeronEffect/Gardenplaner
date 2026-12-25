// Import of plant packs (open format, docs/Pflanzenformat.md): own plants or packs from others.
import { fail } from '@sveltejs/kit';
import { parsePack } from '#lib/data/plants.ts';
import { db } from '#lib/server/db/index.ts';
import { seedPlants } from '#lib/server/db/seed.ts';
import { fetchImages } from '#lib/server/images.ts';
import { syncAllTasks } from '#lib/server/tasks.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	importieren: async ({ request }) => {
		const file = (await request.formData()).get('paket');
		if (!(file instanceof File) || file.size === 0) return fail(400, { importError: 'Bitte eine Pflanzenpaket-Datei (.json) wählen.' });
		let pack;
		try {
			pack = parsePack(JSON.parse(await file.text()));
		} catch (err) {
			const msg = err instanceof SyntaxError ? 'Die Datei ist kein gültiges JSON.' : (err as Error).message;
			return fail(400, { importError: msg });
		}
		await seedPlants(db, pack);
		await syncAllTasks(); // changed culture routes move the tasks of existing rows
		void fetchImages();
		return { imported: `${pack.species.length} Pflanze(n) aus „${pack.name}“ importiert.` };
	}
};
