<script lang="ts" module>
	/** A species for the row ruler, with the dates of its default culture route */
	export interface RulerSpecies {
		id: number;
		slug: string;
		nameDe: string;
		familyDe: string;
		rowSpacingCm: number | null;
		inRowSpacingCm: number | null;
		startDate: string | null;
		endDate: string | null;
		/** Form fields for the new row (season, route, sourcing …) */
		fields: Record<string, string | number>;
	}
</script>

<script lang="ts">
	import { plantColor } from '../data/colors.ts';
	import { formatIsoDate } from '../i18n/de.ts';
	import { rowsInWidth, rowsOverlap } from '../rules/space.ts';
	import {
		MIN_BED_CM,
		boxOf,
		boxesOverlap,
		drawnBox,
		geometryOf,
		movedBox,
		resizedBox,
		rulerRow,
		snap,
		toBed,
		type Box,
		type RulerRow
	} from '../rules/bed-layout.ts';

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
	type Post = (action: string, fields: Record<string, string | number>) => Promise<{ error: string | null; data?: Record<string, unknown> }>;

	let {
		beds,
		rows,
		selectedId = null,
		hrefFor,
		post,
		planned = [],
		species = []
	}: {
		beds: Bed[];
		rows: Row[];
		/** All rows of the season (collision check while drawing or moving rows) */
		planned?: Row[];
		species?: RulerSpecies[];
		selectedId?: number | null;
		hrefFor: (bedId: number) => string;
		/** Enables editing with mouse and keyboard: calls a form action of /gartenplan, resolves to an error message or null */
		post?: Post;
	} = $props();

	// ── Editing (desktop: mouse + keyboard; touch only views) ──
	type Edit = { undo: () => Promise<string | null>; redo: () => Promise<string | null> };
	let svg = $state<SVGSVGElement>();
	let drag = $state<{ id: number; mode: 'move' | 'resize'; p0: DOMPoint; from: Box; box: Box; moved: boolean } | null>(null);
	/** Box shown until the saved data comes back, so the bed does not jump */
	let pending = $state<{ id: number; box: Box } | null>(null);
	let busy = $state(false);
	let message = $state('');
	const undo = $state<Edit[]>([]);
	const redo = $state<Edit[]>([]);
	let swallowClick = false;
	let drawMode = $state(false);
	let drawing = $state<{ p0: DOMPoint; box: Box } | null>(null);
	const selected = $derived(beds.find((b) => b.id === selectedId));

	// Row ruler: pick a species, click a start point in a bed and drag
	let rulerId = $state(0);
	let ownSpacing = $state<number | null>(null);
	const ruler = $derived(species.find((s) => s.id === rulerId));
	// Palette: search + chips grouped by family (replaces the species <select>)
	let query = $state('');
	const palette = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const groups = new Map<string, RulerSpecies[]>();
		for (const sp of species)
			if (!q || sp.nameDe.toLowerCase().includes(q) || sp.familyDe.toLowerCase().includes(q))
				groups.set(sp.familyDe, [...(groups.get(sp.familyDe) ?? []), sp]);
		return [...groups].sort((a, b) => a[0].localeCompare(b[0], 'de'));
	});
	function pick(id: number) {
		rulerId = rulerId === id ? 0 : id;
		ownSpacing = null;
	}
	/** Species chip dragged from the palette onto a bed: drops one full-length row */
	let dragSpecies = $state(false);
	const inRow = $derived(ruler?.inRowSpacingCm || 10);
	const spacing = $derived(ownSpacing || ruler?.rowSpacingCm || 30);
	let draft = $state<{ bed: Bed; from: { a: number; c: number }; row: RulerRow } | null>(null);
	/** Existing row being dragged inside its bed */
	let rowDrag = $state<{ row: Row; bed: Bed; p0: DOMPoint; moved: boolean; offsetCm: number; startCm: number } | null>(null);

	const shown = (b: Bed): Bed => {
		const box = drag?.id === b.id ? drag.box : pending?.id === b.id ? pending.box : null;
		return box ? { ...b, ...geometryOf(b, box) } : b;
	};
	const shownBeds = $derived(beds.map(shown));
	const invalid = (id: number, box: Box) => beds.some((o) => o.id !== id && boxesOverlap(box, boxOf(o)));

	/** Other row of the season that shares ground and time, if any */
	function clash(bedId: number, r: Pick<Row, 'offsetCm' | 'widthCm' | 'startCm' | 'lengthCm' | 'startDate' | 'endDate'>, id = 0) {
		const row = { ...r, quantityMode: 'FULL_ROW' as const };
		return planned.find((o) => o.bedId === bedId && o.id !== id && rowsOverlap(row, o));
	}
	const draftRow = $derived(
		draft && ruler
			? { ...draft.row, startDate: ruler.startDate ?? '', endDate: ruler.endDate ?? '', quantityMode: 'FULL_ROW' as const }
			: null
	);
	const draftClash = $derived(draft && draftRow ? clash(draft.bed.id, draftRow) : undefined);

	function point(e: { clientX: number; clientY: number }) {
		return new DOMPoint(e.clientX, e.clientY).matrixTransform(svg!.getScreenCTM()!.inverse());
	}

	/** Runs an edit, keeps it for undo/redo when it worked */
	async function record(doIt: () => Promise<string | null>, undoIt: () => Promise<string | null>) {
		if (busy) return;
		busy = true;
		const err = await doIt();
		busy = false;
		message = err ?? message;
		if (!err) {
			undo.push({ undo: undoIt, redo: doIt });
			redo.length = 0;
		}
	}

	async function step(from: Edit[], to: Edit[], back: boolean) {
		const e = from.pop();
		if (!e || busy) return;
		busy = true;
		const err = await (back ? e.undo() : e.redo());
		busy = false;
		message = err ?? (back ? 'Rückgängig gemacht.' : 'Wiederholt.');
		(err ? from : to).push(e);
	}

	async function saveBox(id: number, box: Box) {
		const bed = beds.find((b) => b.id === id);
		if (!bed || !post) return 'Beet nicht gefunden.';
		if (invalid(id, box)) return 'Beete dürfen sich nicht überlappen.';
		pending = { id, box };
		const { xCm, yCm, lengthCm, widthCm } = geometryOf(bed, box);
		const { error } = await post('beetLage', { id, xCm, yCm, lengthCm, widthCm });
		pending = null;
		return error;
	}
	const moveBed = (id: number, from: Box, to: Box) => {
		message = '';
		record(
			() => saveBox(id, to),
			() => saveBox(id, from)
		);
	};

	/** Single call for actions without undo (new bed, rotate) */
	async function run(action: string, fields: Record<string, number>) {
		if (!post || busy) return;
		busy = true;
		message = (await post(action, fields)).error ?? '';
		busy = false;
	}

	function rotate() {
		if (selected) run('beetDrehen', { id: selected.id });
	}

	const m = (cm: number) => `${(cm / 100).toLocaleString('de-DE')} m`;

	function plantRow(bed: Bed, row: RulerRow) {
		if (!post || !ruler) return;
		const fields = {
			...ruler.fields,
			bedId: bed.id,
			offsetCm: row.offsetCm,
			widthCm: row.widthCm,
			startCm: row.startCm,
			lengthCm: row.lengthCm,
			rowSpacingCm: spacing === ruler.rowSpacingCm ? '' : spacing
		};
		const plants = ruler.inRowSpacingCm ? ` · ${row.rows * (row.lengthCm / inRow)} Pflanzen` : '';
		let id = 0;
		message = '';
		record(
			async () => {
				const r = await post('reiheNeu', fields);
				if (r.error) return r.error;
				id = Number(r.data?.id);
				message = `${ruler.nameDe} gesetzt: ${m(row.lengthCm)}${plants}, ${ruler.startDate ? `im Beet ${formatIsoDate(ruler.startDate)} – ${formatIsoDate(ruler.endDate ?? '')}` : ''}.`;
				return null;
			},
			async () => (await post('reiheEntfernen', { id })).error
		);
	}

	const placeRow = (id: number, offsetCm: number, startCm: number) => async () =>
		(await post!('reiheLage', { id, offsetCm, startCm })).error;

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
		if (ruler) {
			const from = toBed(bed, point(e));
			draft = { bed, from, row: rulerRow(bed, from, from, inRow, spacing) };
			svg!.setPointerCapture(e.pointerId);
			swallowClick = true;
			return;
		}
		const rowId = Number(el.closest('[data-row]')?.getAttribute('data-row'));
		const row = rowId ? rows.find((r) => r.id === rowId) : undefined;
		if (row) {
			rowDrag = { row, bed, p0: point(e), moved: false, offsetCm: row.offsetCm, startCm: row.startCm };
			return;
		}
		const from = boxOf(bed);
		drag = { id, mode: el.hasAttribute('data-resize') ? 'resize' : 'move', p0: point(e), from, box: from, moved: false };
	}

	function onpointermove(e: PointerEvent) {
		if (drawing) drawing.box = drawnBox(drawing.p0, point(e));
		if (draft) draft.row = rulerRow(draft.bed, draft.from, toBed(draft.bed, point(e)), inRow, spacing);
		if (rowDrag) {
			const p = point(e);
			const d = { x: p.x - rowDrag.p0.x, y: p.y - rowDrag.p0.y };
			if (!rowDrag.moved && Math.hypot(d.x, d.y) < 15) return;
			if (!rowDrag.moved) svg!.setPointerCapture(e.pointerId);
			rowDrag.moved = true;
			const { bed, row } = rowDrag;
			const [da, dc] = bed.rowDirection === 'HORIZONTAL' ? [d.x, d.y] : [d.y, d.x];
			const len = row.lengthCm ?? bed.lengthCm - row.startCm;
			rowDrag.startCm = Math.min(Math.max(0, snap(row.startCm + da)), bed.lengthCm - len);
			rowDrag.offsetCm = Math.min(Math.max(0, snap(row.offsetCm + dc, 5)), bed.widthCm - row.widthCm);
		}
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
		if (draft) {
			commitDraft();
			return;
		}
		if (rowDrag) {
			const { row, moved, offsetCm, startCm, bed } = rowDrag;
			rowDrag = null;
			if (!moved) return;
			swallowClick = true;
			if (offsetCm === row.offsetCm && startCm === row.startCm) return;
			const other = clash(bed.id, { ...row, offsetCm, startCm }, row.id);
			if (other) message = `Geht nicht: überschneidet sich mit ${other.speciesDe}.`;
			else {
				message = '';
				record(placeRow(row.id, offsetCm, startCm), placeRow(row.id, row.offsetCm, row.startCm));
			}
			return;
		}
		const d = drag;
		drag = null;
		if (!d?.moved) return;
		swallowClick = true;
		if (d.box.x !== d.from.x || d.box.y !== d.from.y || d.box.w !== d.from.w || d.box.h !== d.from.h) moveBed(d.id, d.from, d.box);
	}

	function commitDraft() {
		if (!draft) return;
		const { bed, row } = draft;
		const other = draftClash;
		draft = null;
		if (other) message = `Nicht gesetzt: überschneidet sich mit ${other.speciesDe} (${formatIsoDate(other.startDate)} – ${formatIsoDate(other.endDate)}).`;
		else plantRow(bed, row);
	}

	/** While a palette chip is dragged: preview a full-length row at the pointer in the bed below it */
	function ondragover(e: DragEvent) {
		if (!dragSpecies) return;
		const id = Number((e.target as Element).closest('[data-bed]')?.getAttribute('data-bed'));
		const bed = beds.find((b) => b.id === id);
		if (!bed) {
			draft = null;
			return;
		}
		e.preventDefault();
		const { c } = toBed(bed, point(e));
		draft = { bed, from: { a: 0, c }, row: rulerRow(bed, { a: 0, c }, { a: bed.lengthCm, c }, inRow, spacing) };
	}

	function ondrop(e: DragEvent) {
		e.preventDefault();
		dragSpecies = false;
		commitDraft();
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
			draft = null;
			rulerId = 0;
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
		if (!bed || !delta || busy) return;
		e.preventDefault();
		const from = boxOf(bed);
		moveBed(bed.id, from, movedBox(from, delta[0], delta[1]));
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
		<button class="btn" type="button" disabled={!undo.length || busy} onclick={() => step(undo, redo, true)}>↶ Rückgängig</button>
		<button class="btn" type="button" disabled={!redo.length || busy} onclick={() => step(redo, undo, false)}>↷ Wiederholen</button>
	</div>
	{#if species.length}
		<div class="tools">
			<input type="search" class="search" placeholder="Pflanze suchen …" aria-label="Pflanze suchen" bind:value={query} />
			{#if ruler}
				<label
					>Reihenabstand
					<input type="number" min="5" max="300" step="5" class="num" placeholder={String(ruler.rowSpacingCm ?? 30)} bind:value={ownSpacing} /> cm
				</label>
				<span class="muted">In der Reihe {inRow} cm · im Beet klicken und ziehen, Esc beendet</span>
			{:else}
				<span class="muted">Pflanze anklicken und im Beet eine Reihe aufziehen – oder direkt auf ein Beet ziehen.</span>
			{/if}
		</div>
		<div class="palette" role="group" aria-label="Pflanzen für neue Reihen">
			{#each palette as [family, list] (family)}
				<div class="fam">
					<span class="fname">{family}</span>
					{#each list as sp (sp.id)}
						{@const col = plantColor(sp.slug)}
						<button
							type="button"
							class="pchip"
							draggable="true"
							aria-pressed={rulerId === sp.id}
							onclick={() => pick(sp.id)}
							ondragstart={(e) => {
								e.dataTransfer?.setData('text/plain', sp.nameDe);
								rulerId = sp.id;
								ownSpacing = null;
								dragSpecies = true;
							}}
							ondragend={() => {
								dragSpecies = false;
								draft = null;
							}}><i style:background={col.bg}></i>{sp.nameDe}</button
						>
					{/each}
				</div>
			{:else}
				<span class="muted">Keine Pflanze passt zu „{query}“.</span>
			{/each}
		</div>
	{/if}
	<p class="muted status" role="status">{busy ? 'Speichere …' : message}</p>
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
	class:drawing={drawMode || !!ruler}
	{onpointerdown}
	{onpointermove}
	{onpointerup}
	onpointercancel={() => {
		drag = null;
		draft = null;
		rowDrag = null;
	}}
	{onkeydown}
	{ondragover}
	{ondrop}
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
			{#each rowsByBed.get(b.id) ?? [] as r0 (r0.id)}
				{@const r = rowDrag?.moved && rowDrag.row.id === r0.id ? { ...r0, offsetCm: rowDrag.offsetCm, startCm: rowDrag.startCm } : r0}
				{@const rr = rowRect(b, r)}
				{@const c = plantColor(r.speciesSlug)}
				<g data-row={r.id} class="row">
					<rect
						class="rowbox"
						class:bad={rowDrag?.row.id === r.id && rowDrag.moved && !!clash(b.id, r, r.id)}
						x={rr.x}
						y={rr.y}
						width={rr.w}
						height={rr.h}
						fill={c.bg}
						style="stroke: var(--card)"
						stroke-width="3"
					>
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
				</g>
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
	{#if draft && draftRow && ruler}
		{@const rr = rowRect(draft.bed, draftRow as unknown as Row)}
		{@const label = `${m(draft.row.lengthCm)}${ruler.inRowSpacingCm ? ` · ${draft.row.rows * (draft.row.lengthCm / inRow)} Pflanzen` : ''}${draft.row.rows > 1 ? ` · ${draft.row.rows} Reihen` : ''}`}
		<rect class="draft" class:bad={!!draftClash} x={rr.x} y={rr.y} width={rr.w} height={rr.h} />
		<text class="ruler" x={rr.x + rr.w} y={rr.y - font * 0.4} font-size={font * 0.9} text-anchor="end">{label}</text>
	{/if}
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
	.ruler {
		fill: var(--ink);
		font-family: var(--mono);
		paint-order: stroke;
		stroke: var(--bg);
		stroke-width: 6px;
	}
	.row {
		cursor: grab;
	}
	.rowbox.bad {
		stroke: var(--bad-line) !important;
		stroke-width: 8;
	}
	.status {
		min-height: 1.4em;
		margin: 0 0 6px;
	}
	.num {
		width: 5.5em;
	}
	.search {
		width: 220px;
	}
	.palette {
		display: flex;
		flex-direction: column;
		gap: 6px;
		max-height: 190px;
		overflow-y: auto;
		margin-bottom: 8px;
		padding-right: 4px;
	}
	.fam {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 6px;
		align-items: center;
	}
	.fname {
		font-size: 12px;
		color: var(--muted);
		min-width: 150px;
	}
	.pchip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 32px;
		padding: 4px 10px;
		border-radius: 999px;
		border: 1px solid var(--field-line);
		background: var(--field);
		font-size: 13px;
		cursor: grab;
	}
	.pchip:hover {
		border-color: var(--muted);
	}
	.pchip[aria-pressed='true'] {
		background: var(--good-bg);
		border-color: var(--good-line);
		color: var(--good-ink);
		font-weight: 600;
	}
	.pchip i {
		width: 10px;
		height: 10px;
		border-radius: 3px;
	}
	.tools input {
		padding: 6px 8px;
		border-radius: 8px;
		border: 1px solid var(--field-line);
		background: var(--field);
		min-height: 36px;
		font-size: 14px;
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
		.palette,
		.handle {
			display: none;
		}
	}
</style>
