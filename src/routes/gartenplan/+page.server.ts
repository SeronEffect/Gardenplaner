import { fail, redirect } from '@sveltejs/kit';
import { addNextSeason, deletePlanting, getPlanting, listBeds, placeBed, rotateBed, saveBed, savePlanting } from '#lib/server/garden.ts';
import { readPlantingForm } from '#lib/server/garden-forms.ts';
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
		// ?neu opens the property panel of the freshly drawn bed
		redirect(303, `/gartenplan/beet/${id}${yearQuery(url) || '?'}${yearQuery(url) ? '&' : ''}neu`);
	},
	beetDrehen: async ({ request }) => {
		const id = new FormReader(await request.formData()).int('id', 'Beet', { required: true, min: 1 });
		if (!id) return fail(400, { errors: ['Beet fehlt.'] });
		const res = await rotateBed(id);
		return res.ok ? { ok: true } : fail(400, { errors: res.errors });
	},
	/** Row drawn with the ruler; dates come from the culture route like in the row form */
	reiheNeu: async ({ request }) => {
		const fd = await request.formData();
		const bedId = new FormReader(fd).int('bedId', 'Beet', { required: true, min: 1 });
		const { values, errors } = readPlantingForm(fd, bedId ?? 0);
		if (!values || !bedId) return fail(400, { errors });
		const res = await savePlanting(null, values);
		return res.ok ? { id: res.id } : fail(400, { errors: res.issues.map((i) => i.messageDe) });
	},
	/** Row dragged to a new place in its bed (same checks as the row form) */
	reiheLage: async ({ request }) => {
		const f = new FormReader(await request.formData());
		const id = f.int('id', 'Reihe', { required: true, min: 1 });
		const offsetCm = f.int('offsetCm', 'Position', { required: true, min: 0, max: 10_000 });
		const startCm = f.int('startCm', 'Start', { required: true, min: 0, max: 10_000 });
		const p = id ? await getPlanting(id) : null;
		if (f.errors.length || !p || offsetCm === null || startCm === null) return fail(400, { errors: [...f.errors, ...(p ? [] : ['Reihe nicht gefunden.'])] });
		const res = await savePlanting(p.id, {
			seasonId: p.seasonId,
			bedId: p.bedId,
			speciesId: p.speciesId,
			routeId: p.routeId,
			offsetCm,
			widthCm: p.widthCm,
			startCm,
			lengthCm: p.lengthCm,
			rowSpacingCm: p.ownRowSpacingCm,
			quantityMode: p.quantityMode,
			count: p.count,
			startDate: p.startDate,
			endDate: p.endDate,
			sourcing: p.sourcing,
			status: p.status,
			notesDe: p.notesDe
		});
		return res.ok ? { ok: true } : fail(400, { errors: res.issues.map((i) => i.messageDe) });
	},
	/** Undo of a drawn row */
	reiheEntfernen: async ({ request }) => {
		const id = new FormReader(await request.formData()).int('id', 'Reihe', { required: true, min: 1 });
		if (id) await deletePlanting(id);
		return { ok: true };
	}
};
