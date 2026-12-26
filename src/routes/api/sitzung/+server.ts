import { error } from '@sveltejs/kit';
import { setSessionCookie } from '#lib/server/auth.ts';
import { passwordHash } from '#lib/server/devices.ts';
import type { RequestHandler } from './$types';

/**
 * The app exchanges its token (Authorization: Bearer) for the normal session cookie of the web pages.
 * Send it as application/json: SvelteKit's CSRF check refuses a POST without content type.
 */
export const POST: RequestHandler = async ({ cookies, locals, url }) => {
	if (locals.deviceId === null) error(403, 'nur mit App-Token');
	setSessionCookie(cookies, await passwordHash(), url, locals.deviceId);
	return new Response(null, { status: 204 });
};
