// Reminders as normal push notifications on the phone (Web Push with VAPID, only the installed app
// subscribes). Once a day: the tasks that start or end today (from 7:00) and the frost warning
// (from 17:00). The key pair is created on first use and kept in settings – nothing to configure.
import { and, eq, or } from 'drizzle-orm';
import webpush from 'web-push';
import { db } from './db/index.ts';
import * as t from './db/schema.ts';
import { frostWarningOrThrow } from './weather.ts';
import { frostMessage } from '../rules/frost.ts';
import { todayIso } from '../rules/weeks.ts';

export interface PushMessage {
	title: string;
	body: string;
	/** Page opened on tap */
	url: string;
	/** A newer notification with the same tag replaces the older one */
	tag: string;
}

const TASKS_FROM_HOUR = 7;
const FROST_FROM_HOUR = 17;
// Some push services want a contact; set VAPID_SUBJECT=mailto:you@example.org on the server.
const SUBJECT = process.env.VAPID_SUBJECT || 'mailto:gardenplaner@localhost';

let keys: Promise<{ publicKey: string; privateKey: string }> | null = null;

export function vapidKeys() {
	keys ??= (async () => {
		const [s] = await db
			.select({ pub: t.settings.vapidPublicKey, priv: t.settings.vapidPrivateKey })
			.from(t.settings)
			.where(eq(t.settings.id, 1));
		if (s?.pub && s.priv) return { publicKey: s.pub, privateKey: s.priv };
		const k = webpush.generateVAPIDKeys();
		await db.update(t.settings).set({ vapidPublicKey: k.publicKey, vapidPrivateKey: k.privateKey }).where(eq(t.settings.id, 1));
		return k;
	})().catch((err) => {
		keys = null;
		throw err;
	});
	return keys;
}

export async function subscribe(sub: { endpoint: string; p256dh: string; auth: string }) {
	await db
		.insert(t.pushSubscriptions)
		.values(sub)
		.onConflictDoUpdate({ target: t.pushSubscriptions.endpoint, set: { p256dh: sub.p256dh, auth: sub.auth } });
}

export async function unsubscribe(endpoint: string) {
	await db.delete(t.pushSubscriptions).where(eq(t.pushSubscriptions.endpoint, endpoint));
}

/** Sends to every subscribed phone; subscriptions the push service no longer knows are removed. */
export async function sendToAll(msg: PushMessage): Promise<number> {
	const subs = await db.select().from(t.pushSubscriptions);
	if (!subs.length) return 0;
	const { publicKey, privateKey } = await vapidKeys();
	const options = { vapidDetails: { subject: SUBJECT, publicKey, privateKey }, TTL: 12 * 3600 };
	let sent = 0;
	await Promise.all(
		subs.map(async (s) => {
			try {
				await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), options);
				sent++;
			} catch (err) {
				const status = (err as { statusCode?: number }).statusCode;
				if (status === 404 || status === 410) await unsubscribe(s.endpoint);
				else console.warn('[gardenplaner] Push fehlgeschlagen', status ?? (err as Error).message);
			}
		})
	);
	return sent;
}

/** Message for the tasks that start or end today, or null if there are none. */
export async function tasksMessage(today: string): Promise<PushMessage | null> {
	const rows = await db
		.select({ titleDe: t.tasks.titleDe, dueStart: t.tasks.dueStart })
		.from(t.tasks)
		.where(and(eq(t.tasks.status, 'OPEN'), or(eq(t.tasks.dueStart, today), eq(t.tasks.dueEnd, today))));
	if (!rows.length) return null;
	const titles = [...new Set(rows.map((r) => r.titleDe))];
	const more = titles.length > 4 ? ` + ${titles.length - 4} weitere` : '';
	const lastDay = rows.filter((r) => r.dueStart !== today).length;
	return {
		title: `${rows.length} ${rows.length === 1 ? 'Aufgabe' : 'Aufgaben'} heute${lastDay ? ` (${lastDay} letzter Tag)` : ''}`,
		body: titles.slice(0, 4).join(' · ') + more,
		url: '/garten',
		tag: 'aufgaben'
	};
}

const berlinHour = () =>
	Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));

/** Runs every few minutes; each push goes out at most once a day (the day is stored, so restarts are safe). */
export async function pushTick(): Promise<void> {
	const [s] = await db
		.select({ tasks: t.settings.pushTasksSent, frost: t.settings.pushFrostSent })
		.from(t.settings)
		.where(eq(t.settings.id, 1));
	if (!s) return;
	if (!(await db.$count(t.pushSubscriptions))) return;
	const today = todayIso();
	const hour = berlinHour();
	if (s.tasks !== today && hour >= TASKS_FROM_HOUR) {
		await db.update(t.settings).set({ pushTasksSent: today }).where(eq(t.settings.id, 1));
		const msg = await tasksMessage(today);
		if (msg) await sendToAll(msg);
	}
	if (s.frost !== today && hour >= FROST_FROM_HOUR) {
		const w = await frostWarningOrThrow(today); // no forecast → try again at the next tick
		await db.update(t.settings).set({ pushFrostSent: today }).where(eq(t.settings.id, 1));
		if (w) await sendToAll({ ...frostMessage(w), url: '/garten', tag: 'frost' });
	}
}

/** Started once from hooks.server.ts */
export function startPushSchedule(): void {
	const run = () => pushTick().catch((err) => console.warn('[gardenplaner] Push-Plan', (err as Error).message));
	setInterval(run, 10 * 60_000).unref();
	setTimeout(run, 30_000).unref();
}
