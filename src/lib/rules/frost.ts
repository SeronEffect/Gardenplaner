// Frost warning (before the P7 sensors): forecast lows of the next days against the frost-tender
// crops that stand outside on those days. Pure function, the forecast comes from server/weather.ts.

/** Warn at or below this forecast low (2 m air temperature; ground frost is likely from about +3 °C) */
export const FROST_AT_C = 3;
/** How many days ahead (after today) are checked */
export const FROST_DAYS = 3;

export interface DayLow {
	/** ISO date */
	date: string;
	minC: number;
}

export interface OutdoorCrop {
	speciesDe: string;
	bedName: string;
	bedType: 'FLAT' | 'RAISED' | 'GREENHOUSE' | 'POTS';
	minTempC: number | null;
	startDate: string;
	endDate: string;
}

export interface FrostWarning {
	/** Frost nights, earliest first */
	nights: DayLow[];
	lowestC: number;
	/** "Tomate (Beet 1)", sorted, without duplicates */
	crops: string[];
}

export function frostWarning(days: readonly DayLow[], crops: readonly OutdoorCrop[], today: string): FrostWarning | null {
	const nights = days.filter((d) => d.date > today && d.minC <= FROST_AT_C).slice(0, FROST_DAYS);
	if (!nights.length) return null;
	const hit = crops.filter(
		(c) =>
			c.bedType !== 'GREENHOUSE' &&
			c.minTempC !== null &&
			c.minTempC > 0 &&
			nights.some((n) => c.startDate <= n.date && c.endDate >= n.date)
	);
	if (!hit.length) return null;
	return {
		nights,
		lowestC: Math.min(...nights.map((n) => n.minC)),
		crops: [...new Set(hit.map((c) => `${c.speciesDe} (${c.bedName})`))].sort((a, b) => a.localeCompare(b, 'de'))
	};
}

const day = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const deg = (c: number) => `${Math.round(c).toString().replace('-', '−')} °C`;

/** Text for the banner and the push notification */
export function frostMessage(w: FrostWarning): { title: string; body: string } {
	const when = w.nights.map((n) => day(n.date)).join(', ');
	return {
		title: `Frostgefahr, bis ${deg(w.lowestC)} – Nacht zum ${when}`,
		body: `Abdecken oder reinholen: ${w.crops.join(', ')}`
	};
}
