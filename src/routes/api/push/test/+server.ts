import { json } from '@sveltejs/kit';
import { sendToAll } from '#lib/server/push.ts';
import type { RequestHandler } from './$types';

/** "Test senden" button: one notification to every subscribed phone */
export const POST: RequestHandler = async () =>
	json({
		sent: await sendToAll({
			title: 'Gardenplaner',
			body: 'Benachrichtigungen funktionieren. 🌱',
			url: '/garten',
			tag: 'test'
		})
	});
