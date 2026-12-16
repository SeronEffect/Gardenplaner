import { describe, expect, it } from 'vitest';
import { frostMessage, frostWarning, type OutdoorCrop } from './frost.ts';

const crop = (o: Partial<OutdoorCrop> = {}): OutdoorCrop => ({
	speciesDe: 'Tomate',
	bedName: 'Beet 1',
	bedType: 'FLAT',
	minTempC: 5,
	startDate: '2027-05-01',
	endDate: '2027-09-30',
	...o
});
const days = [
	{ date: '2027-05-10', minC: -3 }, // today: ignored
	{ date: '2027-05-11', minC: 4 },
	{ date: '2027-05-12', minC: -1 },
	{ date: '2027-05-13', minC: 0 }
];

describe('frostWarning', () => {
	it('warns for frost-tender crops outside on frost nights', () => {
		const w = frostWarning(days, [crop(), crop({ speciesDe: 'Gurke', bedName: 'Hochbeet', bedType: 'RAISED' })], '2027-05-10');
		expect(w?.nights.map((n) => n.date)).toEqual(['2027-05-12', '2027-05-13']);
		expect(w?.lowestC).toBe(-1);
		expect(w?.crops).toEqual(['Gurke (Hochbeet)', 'Tomate (Beet 1)']);
	});

	it('ignores greenhouse beds, hardy crops and rows not yet planted', () => {
		const crops = [
			crop({ bedType: 'GREENHOUSE' }),
			crop({ speciesDe: 'Kohlrabi', minTempC: null }),
			crop({ startDate: '2027-05-20' })
		];
		expect(frostWarning(days, crops, '2027-05-10')).toBeNull();
	});

	it('no warning without frost', () => {
		expect(frostWarning([{ date: '2027-05-11', minC: 3.5 }], [crop()], '2027-05-10')).toBeNull();
	});
});

describe('frostMessage', () => {
	it('names nights, lowest value and crops', () => {
		const w = frostWarning(days, [crop()], '2027-05-10')!;
		expect(frostMessage(w)).toEqual({
			title: 'Frostgefahr, bis −1 °C – Nacht zum 12.05., 13.05.',
			body: 'Abdecken oder reinholen: Tomate (Beet 1)'
		});
	});
});

it('warns from 3 °C on (ground frost)', () => {
	expect(frostWarning([{ date: '2027-05-11', minC: 3 }], [crop()], '2027-05-10')?.lowestC).toBe(3);
});
