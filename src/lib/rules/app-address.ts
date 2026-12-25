// Address under which the Android app reaches the server. Plain http only inside a private network
// (home network, Tailscale), otherwise https. Same rule in the app: android/…/Address.kt

function isPrivateHost(host: string): boolean {
	const h = host.toLowerCase();
	if (h.startsWith('[')) return /^\[(::1\]|f[cd]|fe[89ab])/.test(h);
	const ip = h.match(/^(\d+)\.(\d+)\.\d+\.\d+$/);
	if (ip) {
		const [a, b] = [Number(ip[1]), Number(ip[2])];
		return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127);
	}
	return !h.includes('.') || /\.(local|lan|internal|home\.arpa|fritz\.box|ts\.net)$/.test(h);
}

export const isLoopback = (host: string) => /^(localhost|127\..*|\[::1\])$/.test(host);

/** Origin for the QR code, or a German error message */
export function appAddress(input: string): { origin: string } | { error: string } {
	const raw = input.trim();
	let url: URL;
	try {
		url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `http://${raw}`);
	} catch {
		return { error: 'Das ist keine gültige Adresse. Beispiel: http://192.168.178.20:3000' };
	}
	if (!['http:', 'https:'].includes(url.protocol)) return { error: 'Die Adresse muss mit http:// oder https:// beginnen.' };
	if (isLoopback(url.hostname)) return { error: 'localhost ist auf dem Handy das Handy selbst. Bitte die Adresse dieses Rechners im Heimnetz eintragen.' };
	if (url.protocol === 'http:' && !isPrivateHost(url.hostname)) return { error: 'Über das Internet nur mit https://. Ohne Verschlüsselung geht es nur im Heimnetz oder über Tailscale.' };
	return { origin: url.origin };
}
