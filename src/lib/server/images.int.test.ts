// Picture lookup in the background with a stubbed Wikimedia API.
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeEach, expect, it, vi } from 'vitest';
import { db } from './db/index.ts';
import * as t from './db/schema.ts';
import { fetchImages } from './images.ts';
import { stubServer } from './test/helpers.ts';

let up = true;
let noPicture = '';
const wiki = await stubServer((req) => {
	if (!up) return { status: 503 };
	const q = new URL(req.url!, 'http://x').searchParams;
	const titles = q.get('titles')!.split('|');
	if (q.get('prop') === 'pageimages') return { status: 200, json: { query: { pages: titles.map((title) => (title === noPicture ? { title } : { title, pageimage: `${title}.jpg` })) } } };
	const info = { thumburl: 'https://img/x.jpg', descriptionurl: 'https://commons/x', extmetadata: { Artist: { value: 'Ada' }, LicenseShortName: { value: 'CC BY 4.0' } } };
	return { status: 200, json: { query: { pages: titles.map((title) => ({ title, imageinfo: [info] })) } } };
});

const plant = async (slug: string) => (await db.select().from(t.species).where(eq(t.species.slug, slug)))[0];

beforeEach(async () => {
	vi.stubEnv('WIKIMEDIA_API_URL', wiki.url);
	up = true;
	wiki.calls.length = 0;
	await db.update(t.species).set({ imageUrl: 'alt', imageCredit: null });
	await db.update(t.species).set({ imageUrl: null }).where(sql`${t.species.slug} in ('tomate', 'salat')`);
});
afterAll(async () => {
	await db.update(t.species).set({ imageUrl: null, imageCredit: null, imageLicense: null, imagePageUrl: null });
	vi.unstubAllEnvs();
	await wiki.close();
});

it('füllt fehlende Bilder mit Nachweis, vorhandene bleiben; parallele Aufrufe fragen nicht doppelt', async () => {
	await Promise.all([fetchImages(), fetchImages()]);
	expect(await plant('tomate')).toMatchObject({ imageUrl: 'https://img/x.jpg', imageCredit: 'Ada', imageLicense: 'CC BY 4.0', imagePageUrl: 'https://commons/x' });
	expect((await plant('zwiebel')).imageUrl).toBe('alt');
	expect(wiki.calls.length).toBe(2); // both plants in one article and one file request
});

it('ohne Bild im deutschen Artikel hilft der englische (lateinischer Name)', async () => {
	noPicture = 'Tomate';
	await fetchImages();
	noPicture = '';
	expect((await plant('tomate')).imageUrl).toBe('https://img/x.jpg');
	expect(wiki.calls.some((c) => c.url.includes('titles=Solanum+lycopersicum'))).toBe(true);
});

it('Wikimedia nicht erreichbar: bricht ohne Fehler ab, der nächste Lauf holt nach', async () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	up = false;
	await fetchImages();
	expect(wiki.calls.length).toBe(1);
	expect(warn).toHaveBeenCalledOnce();
	expect((await plant('tomate')).imageUrl).toBeNull();
	up = true;
	await fetchImages();
	expect((await plant('tomate')).imageUrl).toBe('https://img/x.jpg');
	warn.mockRestore();
});
