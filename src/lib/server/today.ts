// "Heute fällig" for the Android app (widget and notifications): one answer that lasts for the next days, so the
// phone can remind without a connection. The app picks the tasks of the day itself (android/…/Today.kt).
import { API_LEVEL, MIN_APP_LEVEL } from '../api-level.ts';
import { taskPlace } from '../i18n/de.ts';
import { FROST_DAYS, frostMessage } from '../rules/frost.ts';
import { addDaysIso, mondayOf } from '../rules/weeks.ts';
import { tasksBetween } from './tasks.ts';
import { frostWarningOrThrow } from './weather.ts';

const DAYS_AHEAD = 7;

/** The warning as it reads on each of the next days; null = no forecast */
async function frostByDay(today: string) {
	const days = [];
	try {
		// One after the other: the first call fills the forecast cache
		for (let i = 0; i < FROST_DAYS; i++) {
			const day = addDaysIso(today, i);
			const w = await frostWarningOrThrow(day);
			if (w) days.push({ day, ...frostMessage(w) });
		}
	} catch (err) {
		console.warn('[gardenplaner] Frostwarnung für die App', (err as Error).message);
		return null;
	}
	return days;
}

export async function todayForApp(today: string) {
	// Overdue as far back as on /garten
	const tasks = await tasksBetween(addDaysIso(mondayOf(today), -21), addDaysIso(today, DAYS_AHEAD));
	return {
		apiLevel: API_LEVEL,
		minAppLevel: MIN_APP_LEVEL,
		today,
		tasks: tasks
			.filter((t) => t.status === 'OPEN')
			.sort((a, b) => a.dueEnd.localeCompare(b.dueEnd))
			.map((t) => ({ title: t.titleDe, place: taskPlace(t), start: t.dueStart, end: t.dueEnd })),
		frost: await frostByDay(today)
	};
}
