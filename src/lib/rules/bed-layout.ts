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
