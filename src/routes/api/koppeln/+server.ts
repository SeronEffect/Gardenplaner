import { error, json } from '@sveltejs/kit';
import { setSessionCookie } from '#lib/server/auth.ts';
import { addDevice, passwordHash, redeemPairingCode } from '#lib/server/devices.ts';
import type { RequestHandler } from './$types';

/** Pairs a phone: with the one-time code from the QR code, or without one after a normal login in the app. */
export const POST: RequestHandler = async ({ request, cookies, locals, url }) => {
	const body = await request.json().catch(() => null);
	const code: unknown = body?.code;
	const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 60) : '';
	if (!name) error(400, 'name fehlt');
	const allowed = typeof code === 'string' ? redeemPairingCode(code) : locals.loggedIn && locals.deviceId === null;
	if (!allowed) error(403, 'Code ungültig oder abgelaufen');
	const device = await addDevice(name);
	setSessionCookie(cookies, await passwordHash(), url, device.id);
	return json({ token: device.token });
};
