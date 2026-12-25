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

/** Reads the fields of PlaceFields.svelte; coordinates win over the place name. */
export async function readPlace(v: { ort: string; lat: string; lon: string }): Promise<Place | { error: string }> {
	const lat = parseCoord(v.lat, 90);
	const lon = parseCoord(v.lon, 180);
	if (lat !== null && lon !== null) return { name: '', lat, lon };
	if (v.lat.trim() || v.lon.trim()) return { error: 'Breite (−90 … 90) und Länge (−180 … 180) als Zahlen angeben.' };
	const ort = v.ort.trim();
	if (!ort) return { error: 'Bitte Ort oder Postleitzahl angeben (für Wetter und Frostwarnung).' };
	try {
		return (await geocode(ort)) ?? { error: `„${ort}“ nicht gefunden. Anders schreiben oder Breite und Länge eintragen.` };
	} catch {
		return { error: 'Die Ortssuche ist gerade nicht erreichbar. Bitte Breite und Länge eintragen.' };
	}
}
