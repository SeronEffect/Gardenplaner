// Plant pictures: looked up at Wikimedia Commons in the background after setup, server start and
// pack import. Only URL + credit are stored, the browser loads the picture from Wikimedia.
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { db } from './db/index.ts';
import * as t from './db/schema.ts';
import { findPlantImages } from './wikimedia.ts';

async function run(force: boolean): Promise<number> {
	const rows = await db
		.select({ id: t.species.id, wikiTitle: t.species.wikiTitle, nameLat: t.species.nameLat })
		.from(t.species)
		.where(and(isNotNull(t.species.wikiTitle), force ? undefined : isNull(t.species.imageUrl)))
		.orderBy(asc(t.species.id));
	const images = await findPlantImages(rows.map((r) => r.wikiTitle!));
	// Second try: the English article, found by the Latin name (redirects there); without the variety,
	// which has no article of its own (e.g. bush and pole beans)
	const species = (nameLat: string) => nameLat.replace(/ var\. .*/, '');
	const rest = rows.filter((r) => r.nameLat && !images.has(r.wikiTitle!));
	const english = rest.length ? await findPlantImages(rest.map((r) => species(r.nameLat)), 'en') : new Map();
	let found = 0;
	for (const { id, wikiTitle, nameLat } of rows) {
		const img = images.get(wikiTitle!) ?? english.get(species(nameLat));
		if (!img) continue;
		await db
			.update(t.species)
			.set({ imageUrl: img.url, imageCredit: img.credit, imageLicense: img.license, imagePageUrl: img.pageUrl })
			.where(eq(t.species.id, id));
		found++;
	}
	return found;
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Fills in missing pictures (`force`: all), one run after the other. Never rejects: without internet or
 * when Wikimedia refuses, the next start or import tries again.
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
