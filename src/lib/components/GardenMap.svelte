<script lang="ts">
	import { plantColor } from '../data/colors.ts';
	import { formatIsoDate } from '../i18n/de.ts';
	import { rowsInWidth } from '../rules/space.ts';
	import { MIN_BED_CM, boxOf, boxesOverlap, drawnBox, geometryOf, movedBox, resizedBox, type Box } from '../rules/bed-layout.ts';

	interface Bed {
		id: number;
		name: string;
		type: string;
		xCm: number;
		yCm: number;
		lengthCm: number;
		widthCm: number;
		rowDirection: 'HORIZONTAL' | 'VERTICAL';
	}
	interface Row {
		id: number;
		bedId: number;
		offsetCm: number;
		widthCm: number;
		startCm: number;
		lengthCm: number | null;
		quantityMode: 'FULL_ROW' | 'COUNT';
		count: number | null;
		inRowSpacingCm: number | null;
		rowSpacingCm?: number | null;
		speciesSlug: string;
		speciesDe: string;
		startDate: string;
		endDate: string;
	}

	let {
		beds,
		rows,
		selectedId = null,
		hrefFor,
		post
	}: {
		beds: Bed[];
		rows: Row[];
		selectedId?: number | null;
		hrefFor: (bedId: number) => string;
		/** Enables editing with mouse and keyboard: calls a form action of /gartenplan, resolves to an error message or null */
		post?: (action: 'beetLage' | 'beetNeu' | 'beetDrehen', fields: Record<string, number>) => Promise<string | null>;
	} = $props();

	// ── Editing (desktop: mouse + keyboard; touch only views) ──
	type Edit = { id: number; from: Box; to: Box };
	let svg = $state<SVGSVGElement>();
	let drag = $state<{ id: number; mode: 'move' | 'resize'; p0: DOMPoint; from: Box; box: Box; moved: boolean } | null>(null);
	/** Box shown until the saved data comes back, so the bed does not jump */
	let pending = $state<{ id: number; box: Box } | null>(null);
	let message = $state('');
	const undo = $state<Edit[]>([]);
	const redo = $state<Edit[]>([]);
	let swallowClick = false;
	let drawMode = $state(false);
	let drawing = $state<{ p0: DOMPoint; box: Box } | null>(null);
	const selected = $derived(beds.find((b) => b.id === selectedId));

	const shown = (b: Bed): Bed => {
		const box = drag?.id === b.id ? drag.box : pending?.id === b.id ? pending.box : null;
		return box ? { ...b, ...geometryOf(b, box) } : b;
	};
	const shownBeds = $derived(beds.map(shown));
	const invalid = (id: number, box: Box) => beds.some((o) => o.id !== id && boxesOverlap(box, boxOf(o)));

	function point(e: PointerEvent) {
		return new DOMPoint(e.clientX, e.clientY).matrixTransform(svg!.getScreenCTM()!.inverse());
	}

	async function apply(id: number, box: Box, history: Edit[] | null, from: Box) {
		const bed = beds.find((b) => b.id === id);
		if (!bed || !post) return false;
		if (invalid(id, box)) {
			message = 'Beete dürfen sich nicht überlappen.';
			return false;
		}
		pending = { id, box };
		const { xCm, yCm, lengthCm, widthCm } = geometryOf(bed, box);
		const err = await post('beetLage', { id, xCm, yCm, lengthCm, widthCm });
		pending = null;
		message = err ?? '';
		if (!err && history) history.push({ id, from, to: box });
		return !err;
	}

	function step(from: Edit[], to: Edit[], back: boolean) {
		const e = from.pop();
		if (!e) return;
		apply(e.id, back ? e.from : e.to, null, back ? e.to : e.from).then((ok) => (ok ? to.push(e) : from.push(e)));
	}

	/** Single call for actions without undo (new bed, rotate) */
	async function run(action: 'beetNeu' | 'beetDrehen', fields: Record<string, number>) {
		if (!post || pending) return;
		message = 'Speichere …';
		message = (await post(action, fields)) ?? '';
	}

	function rotate() {
		if (selected) run('beetDrehen', { id: selected.id });
	}

	function onpointerdown(e: PointerEvent) {
		if (!post || e.pointerType !== 'mouse' || e.button !== 0) return;
		const el = e.target as Element;
		const id = Number(el.closest('[data-bed]')?.getAttribute('data-bed'));
		const bed = beds.find((b) => b.id === id);
		if (drawMode && !bed) {
			const p0 = point(e);
			drawing = { p0, box: drawnBox(p0, p0) };
			svg!.setPointerCapture(e.pointerId);
			return;
		}
		if (!bed) return;
		const from = boxOf(bed);
		drag = { id, mode: el.hasAttribute('data-resize') ? 'resize' : 'move', p0: point(e), from, box: from, moved: false };
	}

	function onpointermove(e: PointerEvent) {
		if (drawing) drawing.box = drawnBox(drawing.p0, point(e));
		if (!drag) return;
		const p = point(e);
		const dx = p.x - drag.p0.x;
		const dy = p.y - drag.p0.y;
		if (!drag.moved && Math.hypot(dx, dy) < 15) return;
		if (!drag.moved) svg!.setPointerCapture(e.pointerId); // only now, so a plain click still opens the bed
		drag.moved = true;
		drag.box = drag.mode === 'move' ? movedBox(drag.from, dx, dy) : resizedBox(drag.from, dx, dy);
	}

	function onpointerup() {
		if (drawing) {
			const { x, y, w, h } = drawing.box;
			drawing = null;
			if (w < MIN_BED_CM || h < MIN_BED_CM) message = 'Zu klein: ein Beet braucht mindestens 50 × 50 cm.';
			else if (invalid(0, { x, y, w, h })) message = 'Beete dürfen sich nicht überlappen.';
			else {
				drawMode = false;
				run('beetNeu', { xCm: x, yCm: y, w, h });
			}
			return;
		}
		const d = drag;
		drag = null;
		if (!d?.moved) return;
		swallowClick = true;
		if (d.box.x !== d.from.x || d.box.y !== d.from.y || d.box.w !== d.from.w || d.box.h !== d.from.h) {
			redo.length = 0;
			apply(d.id, d.box, undo, d.from);
		}
	}

	function onclick(e: MouseEvent) {
		if (swallowClick) e.preventDefault();
		swallowClick = false;
	}

	function onkeydown(e: KeyboardEvent) {
		if (!post) return;
		const k = e.key;
		if (k === 'Escape') {
			drawMode = false;
			drawing = null;
			return;
		}
		if (e.ctrlKey || e.metaKey || e.altKey ? false : k === 'b' || k === 'r') {
			if (k === 'b') drawMode = !drawMode;
			else rotate();
			return;
		}
		if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y' || k === 'Z')) {
			e.preventDefault();
			if (k === 'z') step(undo, redo, true);
			else step(redo, undo, false);
			return;
		}
		const bed = beds.find((b) => b.id === selectedId);
		const d = e.shiftKey ? 100 : 10;
		const delta = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[k];
		if (!bed || !delta || pending) return;
		e.preventDefault();
		const from = boxOf(bed);
		redo.length = 0;
		apply(bed.id, movedBox(from, delta[0], delta[1]), undo, from);
	}

	const PAD = 40;
	const size = (b: Bed) =>
		b.rowDirection === 'HORIZONTAL' ? { w: b.lengthCm, h: b.widthCm } : { w: b.widthCm, h: b.lengthCm };

	const bounds = $derived.by(() => {
		if (!beds.length) return { x: 0, y: 0, w: 1000, h: 600 };
		const xs = beds.flatMap((b) => [b.xCm, b.xCm + size(b).w]);
		const ys = beds.flatMap((b) => [b.yCm, b.yCm + size(b).h]);
		const x = Math.min(...xs) - PAD;
		const y = Math.min(...ys) - PAD;
		const room = post ? 200 : 0; // free space right and below to draw new beds
		return { x, y, w: Math.max(...xs) - x + PAD + room, h: Math.max(...ys) - y + PAD * 2 + room };
	});
	const font = $derived(Math.max(bounds.w, bounds.h * 1.6) / 70);

	/** Rectangle of a row in map coordinates */
	function rowRect(b: Bed, r: Row) {
		const rest = b.lengthCm - r.startCm;
		const len =
			r.lengthCm ??
			(r.quantityMode === 'COUNT' && r.count && r.inRowSpacingCm
				? Math.min(Math.ceil(r.count / rowsInWidth(r.widthCm, r.rowSpacingCm)) * r.inRowSpacingCm, rest)
				: rest);
		return b.rowDirection === 'HORIZONTAL'
			? { x: b.xCm + r.startCm, y: b.yCm + r.offsetCm, w: len, h: r.widthCm, vertical: false }
			: { x: b.xCm + r.offsetCm, y: b.yCm + r.startCm, w: r.widthCm, h: len, vertical: true };
	}

	/** Divider lines between the rows of a multi-row planting (bug-fix-001) */
	function dividers(rr: { x: number; y: number; w: number; h: number; vertical: boolean }, r: Row) {
		const n = rowsInWidth(r.widthCm, r.rowSpacingCm);
		const step = (rr.vertical ? rr.w : rr.h) / n;
		return Array.from({ length: n - 1 }, (_, k) =>
			rr.vertical
				? { x1: rr.x + step * (k + 1), y1: rr.y, x2: rr.x + step * (k + 1), y2: rr.y + rr.h }
				: { x1: rr.x, y1: rr.y + step * (k + 1), x2: rr.x + rr.w, y2: rr.y + step * (k + 1) }
		);
	}

	const rowsByBed = $derived(
		new Map(beds.map((b) => [b.id, rows.filter((r) => r.bedId === b.id)]))
	);
</script>

{#if post}
	<div class="tools">
		<button class="btn" type="button" aria-pressed={drawMode} onclick={() => (drawMode = !drawMode)}>Beet zeichnen</button>
		<button class="btn" type="button" disabled={!selected || !!pending} onclick={rotate}>Reihenrichtung drehen</button>
		<button class="btn" type="button" disabled={!undo.length || !!pending} onclick={() => step(undo, redo, true)}>↶ Rückgängig</button>
		<button class="btn" type="button" disabled={!redo.length || !!pending} onclick={() => step(redo, undo, false)}>↷ Wiederholen</button>
		<span class="muted" role="status">{message || (pending ? 'Speichere …' : '')}</span>
	</div>
{/if}
<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
<svg
	bind:this={svg}
	viewBox="{bounds.x} {bounds.y} {bounds.w} {bounds.h}"
	role={post ? 'application' : 'img'}
	tabindex={post ? 0 : undefined}
	aria-label={post
		? `Lageplan mit ${beds.length} Beeten. Beet anklicken, dann mit den Pfeiltasten um 10 cm verschieben, mit Umschalt um 1 m. R dreht die Reihenrichtung, B zeichnet ein neues Beet, Strg+Z macht rückgängig.`
		: `Lageplan des Gartens mit ${beds.length} Beeten`}
	class:dragging={drag?.moved}
	class:drawing={drawMode}
	{onpointerdown}
	{onpointermove}
	{onpointerup}
	onpointercancel={() => (drag = null)}
	{onkeydown}
	onclickcapture={onclick}
>
	<defs>
		<pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse">
			<path d="M 100 0 L 0 0 0 100" fill="none" style="stroke: var(--line-soft)" stroke-width="2" />
		</pattern>
	</defs>
	<rect x={bounds.x} y={bounds.y} width={bounds.w} height={bounds.h} fill="url(#grid)" />
	<text x={bounds.x + 10} y={bounds.y + font * 1.2} font-size={font * 0.8} style="fill: var(--muted)">1 Kästchen = 1 m</text>

	{#each shownBeds as b (b.id)}
		{@const s = size(b)}
		<a href={hrefFor(b.id)} aria-label="Beet {b.name} öffnen" data-bed={b.id} draggable="false">
			<rect
				class="bed"
				class:bad={drag?.id === b.id && drag.moved && invalid(b.id, drag.box)}
				class:gh={b.type === 'GREENHOUSE'}
				class:sel={b.id === selectedId}
				x={b.xCm}
				y={b.yCm}
				width={s.w}
				height={s.h}
				rx="6"
			/>
			{#each rowsByBed.get(b.id) ?? [] as r (r.id)}
				{@const rr = rowRect(b, r)}
				{@const c = plantColor(r.speciesSlug)}
				<rect x={rr.x} y={rr.y} width={rr.w} height={rr.h} fill={c.bg} style="stroke: var(--card)" stroke-width="3">
					<title>{r.speciesDe}: {formatIsoDate(r.startDate)} – {formatIsoDate(r.endDate)}</title>
				</rect>
				{#each dividers(rr, r) as l, k (k)}
					<line {...l} style="stroke: var(--ink)" stroke-opacity="0.5" stroke-width="3" stroke-dasharray="12 8" />
				{/each}
				{#if (rr.vertical ? rr.w : rr.h) >= font * 1.3}
					{#if rr.vertical}
						<text
							x={rr.x + rr.w / 2}
							y={rr.y + rr.h / 2}
							font-size={font * 0.85}
							fill={c.fg}
							text-anchor="middle"
							dominant-baseline="central"
							transform="rotate(-90 {rr.x + rr.w / 2} {rr.y + rr.h / 2})">{r.speciesDe}</text
						>
					{:else}
						<text
							x={rr.x + font * 0.5}
							y={rr.y + rr.h / 2}
							font-size={font * 0.85}
							fill={c.fg}
							dominant-baseline="central">{r.speciesDe}</text
						>
					{/if}
				{/if}
			{/each}
			<text class="label" x={b.xCm} y={b.yCm + s.h + font * 1.15} font-size={font}>{b.name}</text>
			<path
				class="dir"
				aria-hidden="true"
				stroke-width={font / 8}
				d={b.rowDirection === 'HORIZONTAL'
					? `M${b.xCm + font * 0.6} ${b.yCm + s.h - font * 0.6}h${font * 2}m${-font / 2} ${-font / 3}l${font / 2} ${font / 3}l${-font / 2} ${font / 3}`
					: `M${b.xCm + s.w - font * 0.6} ${b.yCm + font * 0.6}v${font * 2}m${-font / 3} ${-font / 2}l${font / 3} ${font / 2}l${font / 3} ${-font / 2}`}
			><title>Reihen laufen {b.rowDirection === 'HORIZONTAL' ? 'waagerecht' : 'senkrecht'}</title></path>
			{#if drag?.id === b.id && drag.moved}
				<text class="size" x={b.xCm + s.w} y={b.yCm + s.h + font * 1.15} font-size={font * 0.85} text-anchor="end"
					>{(s.w / 100).toLocaleString('de-DE')} × {(s.h / 100).toLocaleString('de-DE')} m</text
				>
			{/if}
			{#if post && b.id === selectedId}
				<rect class="handle" data-resize x={b.xCm + s.w - font * 0.5} y={b.yCm + s.h - font * 0.5} width={font} height={font} rx="3">
					<title>Ziehen ändert die Größe</title>
				</rect>
			{/if}
		</a>
	{/each}
	{#if drawing}
		{@const d = drawing.box}
		<rect class="draft" class:bad={d.w < MIN_BED_CM || d.h < MIN_BED_CM || invalid(0, d)} x={d.x} y={d.y} width={d.w} height={d.h} rx="6" />
		<text class="size" x={d.x + d.w} y={d.y + d.h + font * 1.15} font-size={font * 0.85} text-anchor="end"
			>{(d.w / 100).toLocaleString('de-DE')} × {(d.h / 100).toLocaleString('de-DE')} m</text
		>
	{/if}
</svg>

<style>
	svg {
		width: 100%;
		height: auto;
		display: block;
		background: #121915;
		border-radius: 8px;
		font-family: var(--font);
	}
	.bed {
		fill: var(--card);
		stroke: var(--idle);
		stroke-width: 4;
	}
	.bed.gh {
		fill: #221e2e;
		stroke: var(--c-greenhouse);
	}
	.bed.sel {
		stroke: var(--green);
		stroke-width: 10;
	}
	a:hover .bed {
		stroke: var(--green);
	}
	a:focus-visible .bed {
		stroke: var(--green-dark);
		stroke-width: 12;
	}
	.label {
		font-weight: 700;
		fill: var(--ink);
	}
	.size {
		fill: var(--muted);
		font-family: var(--mono);
	}
	.bed.bad {
		stroke: var(--bad-line);
		stroke-width: 10;
	}
	.handle {
		fill: var(--green);
		cursor: nwse-resize;
	}
	svg[role='application'] {
		user-select: none;
	}
	svg.dragging {
		cursor: grabbing;
	}
	svg.drawing {
		cursor: crosshair;
	}
	.draft {
		fill: var(--good-bg);
		stroke: var(--green);
		stroke-width: 6;
		stroke-dasharray: 16 10;
	}
	.draft.bad {
		stroke: var(--bad-line);
	}
	.dir {
		fill: none;
		stroke: var(--idle);
	}
	.tools [aria-pressed='true'] {
		background: var(--green);
		color: var(--on-accent);
	}
	.tools {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: wrap;
		margin-bottom: 8px;
	}
	@media (pointer: coarse) {
		.tools,
		.handle {
			display: none;
		}
	}
</style>
