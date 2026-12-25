import { afterEach, expect, it, vi } from 'vitest';
import { findPlantImages, stripHtml } from './wikimedia.ts';

// Shapes taken from the MediaWiki API (prop=pageimages, prop=imageinfo&iiprop=url|extmetadata)
const articles = {
	query: {
		normalized: [{ from: 'tagetes', to: 'Tagetes' }],
		redirects: [{ from: 'Tagetes', to: 'Studentenblumen' }],
		pages: {
			'1': { title: 'Tomate', pageimage: 'Tomato_je.jpg' },
			'2': { title: 'Studentenblumen', pageimage: 'Tagetes.jpg' },
			'-1': { title: 'Ohne Bild' }
		}
	}
};
const info = (name: string, meta: object) => ({
	thumburl: `https://upload.wikimedia.org/thumb/${name}/960px-${name}`,
	descriptionurl: `https://commons.wikimedia.org/wiki/File:${name}`,
	extmetadata: meta
});
const files = {
	query: {
		normalized: [{ from: 'File:Tomato_je.jpg', to: 'File:Tomato je.jpg' }],
		pages: {
			'-1': {
				title: 'File:Tomato je.jpg',
				imageinfo: [info('Tomato_je.jpg', { Artist: { value: '<a href="//x">Jengod</a> &amp; friends' }, LicenseShortName: { value: 'CC BY-SA 3.0' } })]
			},
			// No author: must not be used
			'-2': { title: 'File:Tagetes.jpg', imageinfo: [info('Tagetes.jpg', { LicenseShortName: { value: 'CC BY 4.0' } })] }
		}
	}
};
const wiki = async (url: string) => Response.json(url.includes('de.wikipedia.org') ? articles : files);

afterEach(() => vi.useRealTimers());

it('strips HTML from credits', () => {
	expect(stripHtml('<a href="x">Max</a>  &amp;   Co')).toBe('Max & Co');
});

it('finds pictures with licence and author, skips articles without a usable one', async () => {
	const fetchFn = vi.fn(wiki);
	const found = await findPlantImages(['Tomate', 'tagetes', 'Ohne Bild'], 'de', fetchFn);
	expect([...found]).toEqual([
		[
			'Tomate',
			{
				url: 'https://upload.wikimedia.org/thumb/Tomato_je.jpg/960px-Tomato_je.jpg',
				credit: 'Jengod & friends',
				license: 'CC BY-SA 3.0',
				pageUrl: 'https://commons.wikimedia.org/wiki/File:Tomato_je.jpg'
			}
		]
	]);
	expect(fetchFn).toHaveBeenCalledTimes(2);
	expect(fetchFn.mock.calls[1][0]).toContain('File%3ATagetes.jpg'); // normalized + redirect resolved
});

it('public domain needs no author', async () => {
	const page = { title: 'File:Tomato_je.jpg', imageinfo: [info('Tomato_je.jpg', { LicenseShortName: { value: 'Public domain' } })] };
	const found = await findPlantImages(['Tomate'], 'de', async (url) =>
		url.includes('de.wikipedia.org') ? wiki(url) : Response.json({ query: { pages: { '1': page } } })
	);
	expect(found.get('Tomate')).toMatchObject({ credit: 'unbekannt', license: 'Public domain' });
});

it('waits as long as Wikimedia asks (429 with Retry-After), then goes on', async () => {
	vi.useFakeTimers();
	const fetchFn = vi.fn(wiki).mockResolvedValueOnce(new Response('', { status: 429, headers: { 'retry-after': '16' } }));
	const result = findPlantImages(['Tomate'], 'de', fetchFn);
	await vi.advanceTimersByTimeAsync(15_000);
	expect(fetchFn).toHaveBeenCalledTimes(1);
	await vi.advanceTimersByTimeAsync(1_000);
	expect((await result).size).toBe(1);
});

it('gives up on other errors', async () => {
	await expect(findPlantImages(['Tomate'], 'de', async () => new Response('', { status: 503 }))).rejects.toThrow('HTTP 503');
});
