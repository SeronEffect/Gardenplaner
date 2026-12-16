// Public origin of the app, decided per request at runtime (one image for every server).
// adapter-node 6 has no runtime ORIGIN and assumes https without a proxy header (bug-fix-002), which
// breaks CSRF checks and cookies on a plain-http LAN address. scripts/serve.ts fills two internal
// headers from this function and points adapter-node at them (PROTOCOL_HEADER / HOST_HEADER).
export const DEFAULT_ORIGIN = 'http://localhost:3000';

/** ORIGIN from the environment, validated; undefined when not set. */
export function appOrigin(env: Record<string, string | undefined>): string | undefined {
	const raw = env.ORIGIN?.trim();
	if (!raw) return undefined;
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		throw new Error(`ORIGIN must be a full origin like ${DEFAULT_ORIGIN}, got "${raw}"`);
	}
	if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash) {
		throw new Error(`ORIGIN must be a bare http(s) origin without path, got "${raw}"`);
	}
	return url.origin;
}

type Headers = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.split(',')[0].trim();

/**
 * Protocol and host the browser used. A fixed ORIGIN wins; otherwise the Host header, with
 * X-Forwarded-Proto from a reverse proxy (only "http"/"https" accepted) and plain http without one.
 */
export function requestOrigin(headers: Headers, fixed: string | undefined): { proto: string; host: string } {
	if (fixed) {
		const u = new URL(fixed);
		return { proto: u.protocol.slice(0, -1), host: u.host };
	}
	const xfp = first(headers['x-forwarded-proto'])?.toLowerCase();
	return { proto: xfp === 'https' || xfp === 'http' ? xfp : 'http', host: first(headers.host) ?? 'localhost' };
}
