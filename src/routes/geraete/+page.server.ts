import { fail } from '@sveltejs/kit';
import { renderSVG } from 'uqr';
import { appAddress, isLoopback } from '#lib/rules/app-address.ts';
import { CODE_MINUTES, listDevices, newPairingCode, revokeDevice } from '#lib/server/devices.ts';
import { FormReader } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, locals }) => ({
	title: 'Gekoppelte Geräte',
	devices: await listDevices(),
	thisDevice: locals.deviceId,
	// "localhost" does not lead anywhere from the phone: ask for the address instead
	address: isLoopback(url.hostname) ? '' : url.origin
});

export const actions = {
	code: async ({ request }) => {
		const address = String((await request.formData()).get('address') ?? '');
		const a = appAddress(address);
		if ('error' in a) return fail(400, { address, error: a.error });
		const link = `gardenplaner://koppeln?${new URLSearchParams({ url: a.origin, code: newPairingCode() })}`;
		return { address: a.origin, link, qr: renderSVG(link, { border: 2 }), minutes: CODE_MINUTES };
	},
	widerrufen: async ({ request }) => {
		const f = new FormReader(await request.formData());
		const id = f.int('id', 'Gerät', { required: true, min: 1 });
		if (id === null) return fail(400, { error: f.errors.join(' ') });
		await revokeDevice(id);
		return { revoked: true };
	}
} satisfies Actions;
