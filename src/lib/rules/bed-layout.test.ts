import { describe, expect, it } from 'vitest';
import { boxOf, boxesOverlap, drawnBox, geometryOf, movedBox, newBedGeometry, resizedBox, rotatedGeometry } from './bed-layout.ts';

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
});
