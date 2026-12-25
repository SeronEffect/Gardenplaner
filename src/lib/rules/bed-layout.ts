// Bed geometry on the garden map for drag & drop – shared by server and browser.
export interface BedGeometry {
	xCm: number;
	yCm: number;
	/** Rows run along the length */
	lengthCm: number;
	widthCm: number;
	rowDirection: 'HORIZONTAL' | 'VERTICAL';
}
export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export const GRID_CM = 10;
export const MIN_BED_CM = 50;
/** Closer than this to the bed edge counts as the edge (a few pixels on screen) */
const EDGE_CM = 15;

export const snap = (cm: number, step = GRID_CM) => Math.round(cm / step) * step;

/** Rectangle of a bed on the map (length runs left–right for HORIZONTAL beds). */
export function boxOf(b: BedGeometry): Box {
	return b.rowDirection === 'HORIZONTAL'
		? { x: b.xCm, y: b.yCm, w: b.lengthCm, h: b.widthCm }
		: { x: b.xCm, y: b.yCm, w: b.widthCm, h: b.lengthCm };
}

/** Back from a map rectangle to bed fields; the row direction stays. */
export function geometryOf(b: BedGeometry, box: Box): BedGeometry {
	const horizontal = b.rowDirection === 'HORIZONTAL';
	return {
		xCm: box.x,
		yCm: box.y,
		lengthCm: horizontal ? box.w : box.h,
		widthCm: horizontal ? box.h : box.w,
		rowDirection: b.rowDirection
	};
}

/** Moved by a pointer delta, on the grid and not left of / above the garden origin. */
export const movedBox = (b: Box, dx: number, dy: number): Box => ({
	...b,
	x: Math.max(0, snap(b.x + dx)),
	y: Math.max(0, snap(b.y + dy))
});

/** Resized at the bottom-right corner; the top-left corner (origin of the rows) stays. */
export const resizedBox = (b: Box, dx: number, dy: number): Box => ({
	...b,
	w: Math.max(MIN_BED_CM, snap(b.w + dx)),
	h: Math.max(MIN_BED_CM, snap(b.h + dy))
});

export const boxesOverlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Rectangle drawn from one pointer position to another, on the grid and not left of / above the origin. */
export function drawnBox(a: { x: number; y: number }, b: { x: number; y: number }): Box {
	const [x1, x2] = [a.x, b.x].map((v) => Math.max(0, snap(v))).sort((p, q) => p - q);
	const [y1, y2] = [a.y, b.y].map((v) => Math.max(0, snap(v))).sort((p, q) => p - q);
	return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/** New bed from a drawn rectangle: rows run along the longer side. */
export const newBedGeometry = (box: Box): BedGeometry =>
	geometryOf({ rowDirection: box.w >= box.h ? 'HORIZONTAL' : 'VERTICAL' } as BedGeometry, box);

/** Same rectangle on the map, rows turned by 90° (length and width swap). */
export const rotatedGeometry = (b: BedGeometry): BedGeometry => ({
	...b,
	lengthCm: b.widthCm,
	widthCm: b.lengthCm,
	rowDirection: b.rowDirection === 'HORIZONTAL' ? 'VERTICAL' : 'HORIZONTAL'
});

/** A map point in bed coordinates: `a` along the rows, `c` across them, both from the top-left corner. */
export function toBed(b: BedGeometry, p: { x: number; y: number }) {
	return b.rowDirection === 'HORIZONTAL' ? { a: p.x - b.xCm, c: p.y - b.yCm } : { a: p.y - b.yCm, c: p.x - b.xCm };
}

export interface RulerRow {
	startCm: number;
	lengthCm: number;
	offsetCm: number;
	widthCm: number;
}

/** Start and size of a drag along one axis, inside 0…max. No extent = `fallback` cm centred on the start point. */
function span(from: number, to: number, max: number, grid: number, fallback: number): [number, number] {
	const inside = (v: number) => (v < EDGE_CM ? 0 : v > max - EDGE_CM ? max : snap(v, grid));
	const lo = inside(Math.min(from, to));
	const hi = inside(Math.max(from, to));
	if (hi > lo) return [lo, hi - lo];
	const size = Math.min(fallback, max);
	return [Math.min(Math.max(0, snap(from - size / 2, grid)), max - size), size];
}

/**
 * Area drawn from a start point to the pointer (both in bed coordinates): exactly what was marked, on the
 * grid (10 cm along, 5 cm across like the row spacings). Plant spacing only sizes a direction without drag,
 * so a plain click gives one plant and a straight line one row.
 */
export function rulerRow(
	bed: { lengthCm: number; widthCm: number },
	from: { a: number; c: number },
	to: { a: number; c: number },
	inRow: number,
	rowSpacing: number
): RulerRow {
	const [startCm, lengthCm] = span(from.a, to.a, bed.lengthCm, GRID_CM, inRow);
	const [offsetCm, widthCm] = span(from.c, to.c, bed.widthCm, 5, rowSpacing);
	return { startCm, lengthCm, offsetCm, widthCm };
}
