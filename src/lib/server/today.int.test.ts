// What the Android app fetches for its widget and notifications (issue #40).
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { API_LEVEL, MIN_APP_LEVEL } from '../api-level.ts';
import { FROST_DAYS } from '../rules/frost.ts';
import { addDaysIso } from '../rules/weeks.ts';
import { db } from './db/index.ts';
import * as t from './db/schema.ts';
import { savePlanting } from './garden.ts';
import { todayForApp } from './today.ts';
import { ids, resetGarden, row, stubServer } from './test/helpers.ts';

const TODAY = '2027-05-12'; // Wednesday
let meteoUp = true;
const meteo = await stubServer(() => {
	if (!meteoUp) return { status: 503 };
	const time = Array.from({ length: FROST_DAYS + 1 }, (_, i) => addDaysIso(TODAY, i));
	return { status: 200, json: { daily: { time, temperature_2m_min: [9, 9, -1.5, 9] } } };
});
beforeAll(() => {
	process.env.OPEN_METEO_URL = meteo.url;
});
afterAll(() => meteo.close());
beforeEach(resetGarden);

const own = async (titleDe: string, dueStart: string, dueEnd: string, over = {}) =>
	db.insert(t.tasks).values({ titleDe, dueStart, dueEnd, type: 'MANUAL', location: 'BED', ...over });

it('liefert offene Aufgaben: Überfälliges wie im Tab „Heute“ und die nächsten 7 Tage, früheste Frist zuerst', async () => {
	const { bed } = await ids('tomate');
	await own('zu alt', '2027-04-10', '2027-04-18');
	await own('überfällig', '2027-04-19', '2027-04-19');
	await own('läuft lange', '2027-05-01', '2027-05-30', { bedId: bed.id });
	await own('endet heute', '2027-05-10', TODAY);
	await own('erledigt', TODAY, TODAY, { status: 'DONE' });
	await own('in 7 Tagen', '2027-05-19', '2027-05-19');
	await own('in 8 Tagen', '2027-05-20', '2027-05-20');

	const { tasks, ...rest } = await todayForApp(TODAY);
	expect(tasks).toEqual([
		{ title: 'überfällig', place: 'Allgemein', start: '2027-04-19', end: '2027-04-19' },
		{ title: 'endet heute', place: 'Allgemein', start: '2027-05-10', end: TODAY },
		{ title: 'in 7 Tagen', place: 'Allgemein', start: '2027-05-19', end: '2027-05-19' },
		{ title: 'läuft lange', place: 'Beet 1', start: '2027-05-01', end: '2027-05-30' }
	]);
	expect(rest).toEqual({ apiLevel: API_LEVEL, minAppLevel: MIN_APP_LEVEL, today: TODAY, frost: [] });
});

it('liefert die Frostwarnung für jeden Tag, an dem sie gilt', async () => {
	await savePlanting(null, await row('tomate', { startDate: '2027-05-10', endDate: '2027-09-30' }));
	const warning = { title: 'Frostgefahr, bis −1 °C – Nacht zum 14.05.', body: 'Abdecken oder reinholen: Tomate (Beet 1)' };
	expect((await todayForApp(TODAY)).frost).toEqual([
		{ day: '2027-05-12', ...warning },
		{ day: '2027-05-13', ...warning }
	]);
});

it('ohne Vorhersage ist Frost unbekannt (null), nicht „kein Frost“', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(Date.now() + 2 * 3600_000); // past the 1 h forecast cache
	meteoUp = false;
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	expect((await todayForApp(TODAY)).frost).toBeNull();
	meteoUp = true;
	warn.mockRestore();
	vi.useRealTimers();
});
