// Place or postcode → coordinates for the setup (Open-Meteo geocoding, free, no key).
export interface Place {
	name: string;
	lat: number;
	lon: number;
}

/** null = nothing found; throws when the service cannot be reached */
export async function geocode(query: string): Promise<Place | null> {
	// OPEN_METEO_GEO_URL: stub server in tests
	const base = process.env.OPEN_METEO_GEO_URL || 'https://geocoding-api.open-meteo.com';
	const url = `${base}/v1/search?name=${encodeURIComponent(query)}&count=1&language=de&format=json`;
	const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
	if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
	const json = (await res.json()) as { results?: { name: string; admin1?: string; latitude: number; longitude: number }[] };
	const r = json.results?.[0];
	return r ? { name: r.admin1 ? `${r.name}, ${r.admin1}` : r.name, lat: r.latitude, lon: r.longitude } : null;
}

/** Coordinates typed in by hand ("52,27" or "52.27"); null when empty or out of range */
export function parseCoord(raw: string, max: number): number | null {
	const n = Number(raw.trim().replace(',', '.'));
	return raw.trim() && Number.isFinite(n) && Math.abs(n) <= max ? n : null;
}
