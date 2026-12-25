import { describe, expect, it } from 'vitest';
import { boxOf, boxesOverlap, drawnBox, geometryOf, movedBox, newBedGeometry, resizedBox, rotatedGeometry, rulerRow, toBed } from './bed-layout.ts';

const h = { xCm: 100, yCm: 0, lengthCm: 400, widthCm: 120, rowDirection: 'HORIZONTAL' as const };
const v = { ...h, rowDirection: 'VERTICAL' as const };

describe('bed layout', () => {
	it('maps length to the row direction and back', () => {
		expect(boxOf(h)).toEqual({ x: 100, y: 0, w: 400, h: 120 });
		expect(boxOf(v)).toEqual({ x: 100, y: 0, w: 120, h: 400 });
		expect(geometryOf(v, { x: 0, y: 0, w: 150, h: 500 })).toMatchObject({ lengthCm: 500, widthCm: 150 });
	});

	it('moves on a 10 cm grid and never below 0', () => {
		expect(movedBox(boxOf(h), 34, -7)).toMatchObject({ x: 130, y: 0 });
		expect(movedBox(boxOf(h), -500, 0).x).toBe(0);
	});

	it('resizes at the corner with a minimum size', () => {
		expect(resizedBox(boxOf(h), 26, -100)).toEqual({ x: 100, y: 0, w: 430, h: 50 });
	});

	it('detects overlap but not touching edges', () => {
		expect(boxesOverlap({ x: 0, y: 0, w: 100, h: 100 }, { x: 100, y: 0, w: 50, h: 50 })).toBe(false);
		expect(boxesOverlap({ x: 0, y: 0, w: 100, h: 100 }, { x: 90, y: 90, w: 50, h: 50 })).toBe(true);
	});

	it('draws a box in any direction on the grid', () => {
		expect(drawnBox({ x: 304, y: 96 }, { x: 98, y: -20 })).toEqual({ x: 100, y: 0, w: 200, h: 100 });
	});

	it('new beds run their rows along the longer side', () => {
		expect(newBedGeometry({ x: 0, y: 0, w: 100, h: 300 })).toMatchObject({ rowDirection: 'VERTICAL', lengthCm: 300, widthCm: 100 });
		expect(newBedGeometry({ x: 0, y: 0, w: 300, h: 100 })).toMatchObject({ rowDirection: 'HORIZONTAL', lengthCm: 300 });
	});

	it('rotating keeps the rectangle on the map', () => {
		expect(boxOf(rotatedGeometry(h))).toEqual(boxOf(h));
		expect(rotatedGeometry(h).rowDirection).toBe('VERTICAL');
	});

	it('converts map points into bed coordinates', () => {
		expect(toBed(h, { x: 150, y: 30 })).toEqual({ a: 50, c: 30 });
		expect(toBed(v, { x: 150, y: 30 })).toEqual({ a: 30, c: 50 });
	});

	describe('ruler', () => {
		const beet2 = { lengthCm: 400, widthCm: 400 };
		it('takes exactly the marked area, whatever the plant spacing (potato 30 × 60)', () => {
			expect(rulerRow(beet2, { a: 0, c: 0 }, { a: 400, c: 200 }, 30, 60)).toEqual({ startCm: 0, lengthCm: 400, offsetCm: 0, widthCm: 200 });
			expect(rulerRow(beet2, { a: 0, c: 0 }, { a: 200, c: 400 }, 30, 60)).toEqual({ startCm: 0, lengthCm: 200, offsetCm: 0, widthCm: 400 });
		});
		it('catches the bed edge, so no strip stays free there', () => {
			expect(rulerRow(beet2, { a: 9, c: 12 }, { a: 391, c: 387 }, 30, 60)).toEqual({ startCm: 0, lengthCm: 400, offsetCm: 0, widthCm: 400 });
		});
		it('two areas can touch without a gap', () => {
			const left = rulerRow(beet2, { a: 2, c: 3 }, { a: 198, c: 390 }, 30, 60);
			expect(rulerRow(beet2, { a: 203, c: 3 }, { a: 390, c: 390 }, 50, 60).startCm).toBe(left.startCm + left.lengthCm);
		});
		it('can be drawn backwards and stops at the bed edge', () => {
			const bed = { lengthCm: 404, widthCm: 123 };
			expect(rulerRow(bed, { a: 200, c: 100 }, { a: -60, c: 900 }, 50, 60)).toEqual({ startCm: 0, lengthCm: 200, offsetCm: 100, widthCm: 23 });
			expect(rulerRow(bed, { a: 200, c: 0 }, { a: 900, c: 50 }, 50, 60)).toMatchObject({ startCm: 200, lengthCm: 204 });
		});
		it('a straight line is one row, a plain click one plant, both inside the bed', () => {
			expect(rulerRow(beet2, { a: 0, c: 100 }, { a: 400, c: 101 }, 30, 60)).toEqual({ startCm: 0, lengthCm: 400, offsetCm: 70, widthCm: 60 });
			expect(rulerRow(beet2, { a: 398, c: 398 }, { a: 398, c: 398 }, 30, 60)).toEqual({ startCm: 370, lengthCm: 30, offsetCm: 340, widthCm: 60 });
		});
	});
});
