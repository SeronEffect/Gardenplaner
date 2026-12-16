<script lang="ts">
	import { deserialize } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import GardenMap, { type RulerSpecies } from '#lib/components/GardenMap.svelte';
	import { plantingWindow } from '#lib/rules/space.ts';
	import { SEASON_STATUS } from '#lib/i18n/de.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const year = $derived(data.season?.year ?? new Date().getFullYear());
	const q = $derived(`?jahr=${year}`);
	const selectedId = $derived(page.params.id ? Number(page.params.id) : null);

	// Date slider: day of the selected season
	const DAY = 86_400_000;
	const daysInYear = $derived(year % 4 === 0 ? 366 : 365);
	function defaultDay(y: number) {
		const now = new Date();
		const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
		const start = Date.UTC(y, 0, 1);
		// Today if it lies in this season's growing period (March–October), else mid-June
		const growing = now.getFullYear() === y && now.getMonth() >= 2 && now.getMonth() <= 9;
		return Math.round(((growing ? today : Date.UTC(y, 5, 15)) - start) / DAY);
	}
	let day = $state(0);
	$effect.pre(() => {
		day = defaultDay(year);
	});
	const dateIso = $derived(new Date(Date.UTC(year, 0, 1) + day * DAY).toISOString().slice(0, 10));
	const dateLabel = $derived(new Date(dateIso).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' }));
	const visibleRows = $derived(data.plantings.filter((p) => p.startDate <= dateIso && dateIso <= p.endDate));

	/** Runs a map action of /gartenplan; resolves to an error message (or null) and the action's data */
	async function post(action: string, fields: Record<string, string | number>) {
		const body = new FormData();
		for (const [k, v] of Object.entries(fields)) body.set(k, String(v));
		try {
			const res = await fetch(`/gartenplan?/${action}&jahr=${year}`, { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } });
			const result = deserialize(await res.text());
			if (result.type === 'redirect') await goto(result.location, { invalidateAll: true });
			else if (result.type === 'success') await invalidateAll();
			else {
				const errors = result.type === 'failure' ? (result.data?.errors as string[] | undefined) : undefined;
				return { error: errors?.join(' ') ?? 'Speichern fehlgeschlagen.' };
			}
			return { error: null, data: result.type === 'success' ? result.data : undefined };
		} catch {
			return { error: 'Keine Verbindung – nicht gespeichert.' };
		}
	}

	/** Species for the row ruler: dates and form fields from the default culture route (like the row form) */
	const rulerSpecies = $derived.by((): RulerSpecies[] => {
		const season = data.season;
		if (!season) return [];
		return data.species.map((s) => {
			const route = s.routes.find((r) => r.isDefault) ?? s.routes[0];
			let dates: { startDate: string | null; endDate: string | null } = { startDate: null, endDate: null };
			try {
				if (route) dates = plantingWindow(route.steps, data.frost, season.year, s.lifespanYears);
			} catch {
				/* route without usable steps: the server reports the missing dates */
			}
			return {
				id: s.id,
				slug: s.slug,
				nameDe: s.nameDe,
				familyDe: s.familyDe,
				rowSpacingCm: s.rowSpacingCm,
				inRowSpacingCm: s.inRowSpacingCm,
				...dates,
				fields: {
					seasonId: season.id,
					speciesId: s.id,
					routeId: route?.id ?? '',
					sourcing: s.defaultSourcing,
					status: 'PLANNED',
					quantityMode: 'FULL_ROW'
				}
			};
		});
	});

	function changeSeason(e: Event) {
		const y = (e.currentTarget as HTMLSelectElement).value;
		goto(`${page.url.pathname}?jahr=${y}`);
	}
</script>

<svelte:head>
	<title>Gartenplan {year} – Gardenplaner</title>
</svelte:head>

<div class="head">
	<h1>Gartenplan</h1>
	<label for="saison" class="muted">Saison</label>
	<select id="saison" value={String(year)} onchange={changeSeason}>
		{#each data.seasons as s (s.id)}
			<option value={String(s.year)}>{s.year} ({SEASON_STATUS[s.status]})</option>
		{/each}
	</select>
	<form method="POST" action="/gartenplan?/neueSaison">
		<button class="btn" type="submit">+ Saison {(data.seasons.at(-1)?.year ?? year) + 1}</button>
	</form>
	<a class="btn" href="/gartenplan/beet/neu{q}">+ Beet</a>
</div>

<div class="split">
	<section class="mapcard" aria-label="Lageplan">
		<div class="slider">
			<label for="stand">Stand: <strong>{dateLabel}</strong></label>
			<input id="stand" type="range" min="0" max={daysInYear - 1} bind:value={day} />
			<span class="muted">{visibleRows.length} Reihe(n) belegt</span>
		</div>
		{#if !data.beds.length}
			<p class="muted">Noch keine Beete – zeichne das erste Beet auf den Plan oder lege es über „+ Beet“ an.</p>
		{/if}
		<GardenMap beds={data.beds} rows={visibleRows} {selectedId} hrefFor={(id) => `/gartenplan/beet/${id}${q}`}
			{post}
			planned={data.plantings}
			species={rulerSpecies}
		/>
		<p class="muted hint">Beet anklicken zum Bearbeiten, mit der Maus verschieben, an der grünen Ecke die Größe ändern. „Beet zeichnen“ (B) und ein Rechteck aufziehen legt ein neues Beet an. Für eine Reihe oben eine Pflanze wählen, im Beet auf den Startpunkt klicken und ziehen; Reihen lassen sich danach verschieben. Reihen zeigen, was am gewählten Tag im Beet steht.</p>
	</section>
	<section class="panel">
		{@render children()}
	</section>
</div>

<style>
	.head {
		display: flex;
		gap: 10px;
		align-items: center;
		flex-wrap: wrap;
		margin-bottom: 16px;
	}
	h1 {
		font-size: 28px;
		margin-right: auto;
	}
	select {
		padding: 8px 10px;
		border-radius: 8px;
		border: 1px solid var(--field-line);
		background: var(--field);
		min-height: 40px;
	}
	form {
		margin: 0;
	}
	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 440px);
		gap: 16px;
		align-items: start;
	}
	.mapcard,
	.panel {
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		padding: 14px 16px;
	}
	.slider {
		display: flex;
		gap: 12px;
		align-items: center;
		flex-wrap: wrap;
		margin-bottom: 10px;
		font-size: 14px;
	}
	.slider input {
		flex: 1;
		min-width: 160px;
		accent-color: var(--green);
	}
	.hint {
		margin: 8px 0 0;
	}
	@media (max-width: 1000px) {
		.split {
			grid-template-columns: 1fr;
		}
	}
</style>
