import { fail, redirect } from '@sveltejs/kit';
import { addNextSeason, listBeds, placeBed, rotateBed, saveBed } from '#lib/server/garden.ts';
import { FormReader } from '#lib/server/forms.ts';
import { newBedGeometry } from '#lib/rules/bed-layout.ts';
import type { Actions } from './$types';

// Same limits as the bed form (positions up to 500 m, sizes 0.1–100 m), in cm
const POS = { required: true, min: 0, max: 50_000 };
const SIZE = { required: true, min: 10, max: 10_000 };
const yearQuery = (url: URL) => (url.searchParams.get('jahr') ? `?jahr=${url.searchParams.get('jahr')}` : '');

export const actions: Actions = {
	neueSaison: async () => {
		const year = await addNextSeason();
		redirect(303, `/gartenplan?jahr=${year}`);
	},
	/** Position/size of a bed dragged on the map */
	beetLage: async ({ request }) => {
		const f = new FormReader(await request.formData());
		const id = f.int('id', 'Beet', { required: true, min: 1 });
		const geo = {
			xCm: f.int('xCm', 'Position x', POS) ?? 0,
			yCm: f.int('yCm', 'Position y', POS) ?? 0,
			lengthCm: f.int('lengthCm', 'Länge', SIZE) ?? 0,
			widthCm: f.int('widthCm', 'Breite', SIZE) ?? 0
		};
		if (f.errors.length || !id) return fail(400, { errors: f.errors });
		const res = await placeBed(id, geo);
		return res.ok ? { ok: true } : fail(400, { errors: res.errors });
	},
	/** Bed drawn on the map; opens it so name and type can be set */
	beetNeu: async ({ request, url }) => {
		const f = new FormReader(await request.formData());
		const box = {
			x: f.int('xCm', 'Position x', POS) ?? 0,
			y: f.int('yCm', 'Position y', POS) ?? 0,
			w: f.int('w', 'Breite', SIZE) ?? 0,
			h: f.int('h', 'Höhe', SIZE) ?? 0
		};
		if (f.errors.length) return fail(400, { errors: f.errors });
		const id = await saveBed(null, { name: `Beet ${(await listBeds()).length + 1}`, ...newBedGeometry(box) });
		redirect(303, `/gartenplan/beet/${id}${yearQuery(url)}`);
	},
	beetDrehen: async ({ request }) => {
		const id = new FormReader(await request.formData()).int('id', 'Beet', { required: true, min: 1 });
		if (!id) return fail(400, { errors: ['Beet fehlt.'] });
		const res = await rotateBed(id);
		return res.ok ? { ok: true } : fail(400, { errors: res.errors });
	}
};
