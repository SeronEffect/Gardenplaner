// Push subscription of the installed app (see server/push.ts). Behind the login like every page.
import { error, json } from '@sveltejs/kit';
import { subscribe, unsubscribe, vapidKeys } from '#lib/server/push.ts';
import type { RequestHandler } from './$types';

const str = (v: unknown, max: number) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null);

function endpointOf(body: unknown): string {
	const endpoint = str((body as { endpoint?: unknown } | null)?.endpoint, 1000);
	if (!endpoint || !endpoint.startsWith('https://')) error(400, 'Ungültiges Abo');
	return endpoint;
}

export const GET: RequestHandler = async () => json({ publicKey: (await vapidKeys()).publicKey });

/** Body: PushSubscription.toJSON() */
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	const endpoint = endpointOf(body);
	const keys = (body as { keys?: { p256dh?: unknown; auth?: unknown } }).keys;
	const p256dh = str(keys?.p256dh, 200);
	const auth = str(keys?.auth, 100);
	if (!p256dh || !auth) error(400, 'Ungültiges Abo');
	await subscribe({ endpoint, p256dh, auth });
	return new Response(null, { status: 204 });
};

export const DELETE: RequestHandler = async ({ request }) => {
	await unsubscribe(endpointOf(await request.json().catch(() => null)));
	return new Response(null, { status: 204 });
};
