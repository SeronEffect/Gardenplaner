import { fail, redirect } from '@sveltejs/kit';
import { addNextSeason, placeBed } from '#lib/server/garden.ts';
import { FormReader } from '#lib/server/forms.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	neueSaison: async () => {
		const year = await addNextSeason();
		redirect(303, `/gartenplan?jahr=${year}`);
	},
	/** Position/size of a bed dragged on the map (values in cm, same limits as the bed form) */
	beetLage: async ({ request }) => {
		const f = new FormReader(await request.formData());
		const id = f.int('id', 'Beet', { required: true, min: 1 });
		const geo = {
			xCm: f.int('xCm', 'Position x', { required: true, min: 0, max: 50_000 }) ?? 0,
			yCm: f.int('yCm', 'Position y', { required: true, min: 0, max: 50_000 }) ?? 0,
			lengthCm: f.int('lengthCm', 'Länge', { required: true, min: 10, max: 10_000 }) ?? 0,
			widthCm: f.int('widthCm', 'Breite', { required: true, min: 10, max: 10_000 }) ?? 0
		};
		if (f.errors.length || !id) return fail(400, { errors: f.errors });
		const res = await placeBed(id, geo);
		return res.ok ? { ok: true } : fail(400, { errors: res.errors });
	}
};
