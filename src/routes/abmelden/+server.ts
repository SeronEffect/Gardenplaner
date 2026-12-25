import { redirect } from '@sveltejs/kit';
import { SESSION_COOKIE } from '#lib/server/auth.ts';
import { revokeDevice } from '#lib/server/devices.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, locals }) => {
	// Logging out in the Android app also unpairs the phone, otherwise its token would log it in again
	if (locals.deviceId !== null) await revokeDevice(locals.deviceId);
	cookies.delete(SESSION_COOKIE, { path: '/' });
	redirect(303, '/anmelden');
};
