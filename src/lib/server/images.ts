// Plant pictures: looked up at Wikimedia Commons in the background after setup, server start and
// pack import. Only URL + credit are stored, the browser loads the picture from Wikimedia.
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { db } from './db/index.ts';
import * as t from './db/schema.ts';
import { findPlantImage } from './wikimedia.ts';

const PAUSE_MS = 300; // be polite to the API

async function run(force: boolean): Promise<number> {
	const rows = await db
		.select({ id: t.species.id, wikiTitle: t.species.wikiTitle })
		.from(t.species)
		.where(and(isNotNull(t.species.wikiTitle), force ? undefined : isNull(t.species.imageUrl)))
		.orderBy(asc(t.species.id));
	let found = 0;
	for (const { id, wikiTitle } of rows) {
		const img = await findPlantImage(wikiTitle!);
		if (img) {
			await db
				.update(t.species)
				.set({ imageUrl: img.url, imageCredit: img.credit, imageLicense: img.license, imagePageUrl: img.pageUrl })
				.where(eq(t.species.id, id));
			found++;
		}
		await new Promise((r) => setTimeout(r, PAUSE_MS));
	}
	return found;
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Fills in missing pictures (`force`: all), one run after the other. Never rejects: without internet or
 * when Wikimedia refuses, the run stops and the next start or import continues with the rest.
 */
export function fetchImages(force = false): Promise<void> {
	const next = queue.then(async () => {
		try {
			const found = await run(force);
			if (found) console.log(`[gardenplaner] ${found} Pflanzenbilder gefunden`);
		} catch (err) {
			console.warn('[gardenplaner] Pflanzenbilder nicht abrufbar, neuer Versuch beim nächsten Start:', (err as Error).message);
		}
	});
	queue = next;
	return next;
}
