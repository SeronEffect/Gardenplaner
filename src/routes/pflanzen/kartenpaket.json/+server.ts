// Our card pack as a download (the same file the server writes into the database)
import { json } from '@sveltejs/kit';
import { PACK } from '#lib/data/plants.ts';

export const GET = () =>
	json(PACK, { headers: { 'content-disposition': 'attachment; filename="gardenplaner-karten.json"' } });
