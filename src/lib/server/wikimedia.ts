// Looks up the page image of Wikipedia articles plus author and licence from Wikimedia
// Commons. Many titles per request, because Wikimedia limits the number of requests:
// https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits

export const USER_AGENT = 'Gardenplaner/0.1 (https://github.com/SeronEffect/Gardenplaner)';
const BATCH = 20; // the API allows 50 titles; 20 keeps the URL short
const ATTEMPTS = 5;

export interface PlantImage {
	url: string;
	credit: string;
	license: string;
	pageUrl: string;
}

type Fetch = (url: string) => Promise<Response>;

const defaultFetch: Fetch = (url) => fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(10_000) });

async function query(fetchFn: Fetch, host: string, params: Record<string, string>): Promise<any> {
	// WIKIMEDIA_API_URL: stub server in tests (docker-compose.e2e.yml, *.int.test.ts)
	const url = `${process.env.WIKIMEDIA_API_URL || `https://${host}`}/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', ...params })}`;
	for (let attempt = 1; ; attempt++) {
		const res = await fetchFn(url);
		if (res.ok) return ((await res.json()) as any)?.query ?? {};
		const wait = Number(res.headers.get('retry-after'));
		if (res.status !== 429 || !(wait > 0 && wait <= 120) || attempt === ATTEMPTS) throw new Error(`HTTP ${res.status} von ${host}`);
		await new Promise((r) => setTimeout(r, wait * 1000));
	}
}

/** Removes HTML tags and collapses whitespace (Commons "Artist" is HTML). */
export function stripHtml(html: string): string {
	return html
		.replace(/<[^>]*>/g, '')
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&#0?39;/g, "'")
		.replace(/\s+/g, ' ')
		.trim();
}

/** Pages of the answer by requested title (the API renames titles: normalized form, redirects) */
function byTitle(q: any): (title: string) => any {
	const renamed = new Map<string, string>([...(q.normalized ?? []), ...(q.redirects ?? [])].map((r: any) => [r.from, r.to]));
	const pages = new Map<string, any>(Object.values<any>(q.pages ?? {}).map((p) => [p.title, p]));
	return (title) => {
		const normalized = renamed.get(title) ?? title;
		return pages.get(renamed.get(normalized) ?? normalized);
	};
}

function toImage(info: any): PlantImage | null {
	const license = stripHtml(info?.extmetadata?.LicenseShortName?.value ?? '');
	const free = /^(public domain|cc0)/i.test(license);
	const credit = stripHtml(info?.extmetadata?.Artist?.value ?? '') || (free ? 'unbekannt' : '');
	if (!credit || !license) return null; // other licences require the author's name
	return { url: info.thumburl ?? info.url, credit, license, pageUrl: info.descriptionurl };
}

/** Pictures by article title on `wiki`; articles without a usable picture are left out. */
export async function findPlantImages(wikiTitles: string[], wiki: 'de' | 'en' = 'de', fetchFn: Fetch = defaultFetch): Promise<Map<string, PlantImage>> {
	const found = new Map<string, PlantImage>();
	const titles = [...new Set(wikiTitles)];
	for (let i = 0; i < titles.length; i += BATCH) {
		const batch = titles.slice(i, i + BATCH);
		const article = byTitle(
			await query(fetchFn, `${wiki}.wikipedia.org`, { prop: 'pageimages', piprop: 'name', pilimit: '50', redirects: '1', titles: batch.join('|') })
		);
		const files = batch.flatMap((title) => {
			const name = article(title)?.pageimage;
			return name ? [{ title, file: `File:${name}` }] : [];
		});
		if (!files.length) continue;
		const file = byTitle(
			await query(fetchFn, 'commons.wikimedia.org', {
				prop: 'imageinfo',
				iiprop: 'url|extmetadata',
				iiextmetadatafilter: 'Artist|LicenseShortName',
				iiurlwidth: '960', // one of Wikimedia's standard thumbnail widths
				titles: [...new Set(files.map((f) => f.file))].join('|')
			})
		);
		for (const f of files) {
			const img = toImage(file(f.file)?.imageinfo?.[0]);
			if (img) found.set(f.title, img);
		}
	}
	return found;
}
