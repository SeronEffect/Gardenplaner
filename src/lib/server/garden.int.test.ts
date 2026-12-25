// Rows, tasks, rotation and the shopping list against the real database.
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db/index.ts';
import * as t from './db/schema.ts';
import { deletePlanting, savePlanting } from './garden.ts';
import { listShopping, setInStock, syncShoppingList } from './shopping.ts';
import { setTaskStatus, syncAllTasks } from './tasks.ts';
import { ids, resetGarden, row } from './test/helpers.ts';

const tasksOf = (plantingId: number) => db.select().from(t.tasks).where(eq(t.tasks.plantingId, plantingId));

beforeEach(resetGarden);

describe('Reihen und Aufgaben', () => {
	it('neue Reihe bekommt Daten aus dem Anbauweg und erzeugt Aufgaben; Löschen räumt sie weg', async () => {
		const res = await savePlanting(null, await row('salat'));
		expect(res.ok).toBe(true);
		const id = (res as { id: number }).id;
		const [p] = await db.select().from(t.plantings).where(eq(t.plantings.id, id));
		expect(p.startDate).toMatch(/^2027-/);
		expect(p.endDate! >= p.startDate!).toBe(true);
		expect((await tasksOf(id)).length).toBeGreaterThan(0);

		await deletePlanting(id);
		expect(await tasksOf(id)).toEqual([]);
	});

	it('erledigte Aufgaben bleiben beim Neu-Abgleich (Serverstart) erhalten, offene werden nicht verdoppelt', async () => {
		const { id } = (await savePlanting(null, await row('salat'))) as { id: number };
		const before = await tasksOf(id);
		await setTaskStatus(before[0].id, 'DONE', '2027-05-12');
		await syncAllTasks();
		const after = await tasksOf(id);
		expect(after.length).toBe(before.length);
		expect(after.find((x) => x.id === before[0].id)?.status).toBe('DONE');
	});

	it('zwei Reihen am selben Platz zur selben Zeit werden abgelehnt', async () => {
		expect((await savePlanting(null, await row('salat'))).ok).toBe(true);
		const clash = await savePlanting(null, await row('radieschen'));
		expect(clash.ok).toBe(false);
	});

	it('Fruchtfolge „streng“: gleiche Familie wie im Vorjahr ist gesperrt', async () => {
		const y2026 = await ids('salat', 'Beet 1', 2026);
		expect((await savePlanting(null, await row('salat', { seasonId: y2026.season.id }))).ok).toBe(true);
		const again = await savePlanting(null, await row('salat'));
		expect(again.ok).toBe(false);
	});
});

describe('Einkaufsliste', () => {
	it('rechnet mit der belegten Fläche und dem eigenen Reihenabstand, nicht mit der vollen Beetlänge', async () => {
		const { season, bed } = await ids('kartoffel', 'Beet 2');
		const area = { bedId: bed.id, startCm: 0, offsetCm: 0, lengthCm: 200, widthCm: 400, sourcing: 'SETS' as const };
		const knollen = async () => {
			await syncShoppingList(season.id);
			return (await listShopping(season.id)).find((i) => i.kind === 'SETS' && i.labelDe.includes('Kartoffel'))?.detailDe;
		};
		const res = await savePlanting(null, await row('kartoffel', area));
		expect(res.ok).toBe(true);
		expect(await knollen()).toBe('≈ 36 Knollen'); // 6 rows × 6 plants on half of the 4 × 4 m bed
		const { id } = res as { id: number };
		await savePlanting(id, await row('kartoffel', { ...area, rowSpacingCm: 80 }));
		expect(await knollen()).toBe('≈ 30 Knollen');
		await savePlanting(id, await row('kartoffel', { ...area, startCm: 100, lengthCm: null, rowSpacingCm: null }));
		expect(await knollen()).toBe('≈ 60 Knollen');
	});

	it('entsteht aus dem Plan; „habe ich“ beim Saatgut gilt auch in der nächsten Saison', async () => {
		const s2027 = (await ids('salat')).season;
		await savePlanting(null, await row('salat'));
		await syncShoppingList(s2027.id);
		const list = await listShopping(s2027.id);
		const seed = list.find((i) => i.kind === 'SEED' && i.labelDe.includes('Salat'));
		expect(seed).toBeTruthy();
		await setInStock(seed!.id, true);

		const [s2028] = await db.insert(t.seasons).values({ year: 2028, status: 'PLANNING' }).returning();
		await savePlanting(null, await row('salat', { seasonId: s2028.id, bedId: (await ids('salat', 'Beet 2')).bed.id }));
		await syncShoppingList(s2028.id);
		const next = (await listShopping(s2028.id)).find((i) => i.kind === 'SEED' && i.labelDe.includes('Salat'));
		expect(next?.inStock).toBe(true);
		await db.delete(t.seasons).where(eq(t.seasons.id, s2028.id));
	});
});
