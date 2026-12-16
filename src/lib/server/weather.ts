// Forecast lows from Open-Meteo (free, no key) for the frost warning. Cached for an hour; on any
// error the warning is simply left out, the pages must not fail because of the weather.
import { and, eq, gte, isNotNull, lte, ne } from 'drizzle-orm';
import { db } from './db/index.ts';
import * as t from './db/schema.ts';
import { FROST_DAYS, frostWarning, type DayLow, type FrostWarning } from '../rules/frost.ts';
import { addDaysIso, todayIso } from '../rules/weeks.ts';

/** Braunschweig – used until settings.lat/lon are set */
const DEFAULT_POS = { lat: 52.27, lon: 10.52 };
const TTL = 60 * 60_000;

let cache: { key: string; at: number; days: DayLow[] } | null = null;
/** After a failed request, don't try again for a while (pages would wait for the timeout each time) */
let failedAt = 0;

async function forecastLows(lat: number, lon: number): Promise<DayLow[]> {
	const key = `${lat},${lon}`;
	if (cache?.key === key && Date.now() - cache.at < TTL) return cache.days;
	if (Date.now() - failedAt < 10 * 60_000) throw new Error('Vorhersage kurz zuvor nicht erreichbar');
	// OPEN_METEO_URL: stub server in tests (docker-compose.e2e.yml, *.int.test.ts)
	const base = process.env.OPEN_METEO_URL || 'https://api.open-meteo.com';
	const url =
		`${base}/v1/forecast?latitude=${lat}&longitude=${lon}` +
		`&daily=temperature_2m_min&forecast_days=${FROST_DAYS + 1}&timezone=Europe%2FBerlin`;
	const json = await fetch(url, { signal: AbortSignal.timeout(4000) })
		.then((res) => {
			if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
			return res.json() as Promise<{ daily?: { time: string[]; temperature_2m_min: (number | null)[] } }>;
		})
		.catch((err) => {
			failedAt = Date.now();
			throw err;
		});
	const d = json.daily;
	const days = (d?.time ?? []).flatMap((date, i) => {
		const minC = d!.temperature_2m_min[i];
		return minC === null || minC === undefined ? [] : [{ date, minC }];
	});
	cache = { key, at: Date.now(), days };
	return days;
}

/** Frost warning for the next days, or null (no frost or nothing tender outside). Throws without forecast. */
export async function frostWarningOrThrow(today: string): Promise<FrostWarning | null> {
	const [s] = await db.select({ lat: t.settings.lat, lon: t.settings.lon }).from(t.settings).where(eq(t.settings.id, 1));
	const pos = s?.lat != null && s?.lon != null ? { lat: s.lat, lon: s.lon } : DEFAULT_POS;
	const last = addDaysIso(today, FROST_DAYS);
	const [days, crops] = await Promise.all([
		forecastLows(pos.lat, pos.lon),
		db
			.select({
				speciesDe: t.species.nameDe,
				minTempC: t.species.minTempC,
				bedName: t.beds.name,
				bedType: t.beds.type,
				startDate: t.plantings.startDate,
				endDate: t.plantings.endDate
			})
			.from(t.plantings)
			.innerJoin(t.species, eq(t.plantings.speciesId, t.species.id))
			.innerJoin(t.beds, eq(t.plantings.bedId, t.beds.id))
			.where(
				and(
					ne(t.plantings.status, 'DONE'),
					isNotNull(t.species.minTempC),
					lte(t.plantings.startDate, last),
					gte(t.plantings.endDate, today)
				)
			)
	]);
	return frostWarning(days, crops, today);
}

/** For the pages: like above, but without forecast the warning is just left out. */
export async function getFrostWarning(today = todayIso()): Promise<FrostWarning | null> {
	try {
		return await frostWarningOrThrow(today);
	} catch (err) {
		console.warn('[gardenplaner] Frostwarnung: Wettervorhersage nicht abrufbar', (err as Error).message);
		return null;
	}
}
