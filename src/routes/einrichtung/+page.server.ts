// First-run setup: password, location and our card pack. Reachable only while no password is set
// (hooks.server.ts sends every page here until then); afterwards it redirects to the start page.
import { fail, redirect } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import { MIN_PASSWORD_LENGTH, hashPassword, setSessionCookie } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import * as t from '#lib/server/db/schema.ts';
import { removePackSpecies } from '#lib/server/db/seed.ts';
import { geocode, parseCoord, type Place } from '#lib/server/geocode.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.authEnabled) redirect(303, '/');
	return { minLength: MIN_PASSWORD_LENGTH };
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const f = await request.formData();
		const get = (k: string) => String(f.get(k) ?? '');
		const values = { ort: get('ort'), lat: get('lat'), lon: get('lon'), kartenpaket: f.get('kartenpaket') === 'on' };
		const error = (msg: string) => fail(400, { ...values, error: msg });

		const password = get('password');
		if (password.length < MIN_PASSWORD_LENGTH) return error(`Das Passwort braucht mindestens ${MIN_PASSWORD_LENGTH} Zeichen.`);
		if (password !== get('password2')) return error('Die beiden Passwörter stimmen nicht überein.');

		let place: Place | null;
		const lat = parseCoord(values.lat, 90);
		const lon = parseCoord(values.lon, 180);
		if (lat !== null && lon !== null) place = { name: '', lat, lon };
		else if (values.lat.trim() || values.lon.trim()) return error('Breite (−90 … 90) und Länge (−180 … 180) als Zahlen angeben.');
		else if (values.ort.trim()) {
			try {
				place = await geocode(values.ort.trim());
			} catch {
				return error('Die Ortssuche ist gerade nicht erreichbar. Bitte Breite und Länge eintragen.');
			}
			if (!place) return error(`„${values.ort}“ nicht gefunden. Anders schreiben oder Breite und Länge eintragen.`);
		} else return error('Bitte Ort oder Postleitzahl angeben (für Wetter und Frostwarnung).');

		const hash = await hashPassword(password);
		// Only while still unset: a second browser cannot overwrite a password chosen in the meantime
		const done = await db
			.update(t.settings)
			.set({ passwordHash: hash, lat: place.lat, lon: place.lon, plantPack: values.kartenpaket })
			.where(and(eq(t.settings.id, 1), isNull(t.settings.passwordHash)))
			.returning({ id: t.settings.id });
		if (!done.length) redirect(303, '/anmelden');
		if (!values.kartenpaket) await removePackSpecies(db);
		setSessionCookie(cookies, hash, url);
		redirect(303, '/');
	}
};
