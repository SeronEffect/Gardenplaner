<script lang="ts">
	import { page } from '$app/state';
	import { SEASON_STATUS } from '../i18n/de.ts';

	/** ‹ 2027 in Planung › – replaces the season <select>; keeps the current path, sets ?jahr= */
	let { seasons, year }: { seasons: { year: number; status: string }[]; year: number | null } = $props();

	const sorted = $derived([...seasons].sort((a, b) => a.year - b.year));
	const i = $derived(sorted.findIndex((s) => s.year === year));
	const prev = $derived(i > 0 ? sorted[i - 1] : null);
	const next = $derived(i >= 0 && i < sorted.length - 1 ? sorted[i + 1] : null);
	const href = (y: number) => `${page.url.pathname}?jahr=${y}`;
</script>

<nav class="season" aria-label="Saison wechseln">
	{#if prev}<a class="arrow" href={href(prev.year)} aria-label="Saison {prev.year}">‹</a>{:else}<span class="arrow off" aria-hidden="true">‹</span>{/if}
	<span class="cur" aria-current="page">
		<strong>{year ?? '–'}</strong>
		{#if i >= 0}<span class="muted">{SEASON_STATUS[sorted[i].status]}</span>{/if}
	</span>
	{#if next}<a class="arrow" href={href(next.year)} aria-label="Saison {next.year}">›</a>{:else}<span class="arrow off" aria-hidden="true">›</span>{/if}
</nav>

<style>
	.season {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 2px;
		border: 1px solid var(--field-line);
		border-radius: 999px;
		background: var(--field);
	}
	.arrow {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		height: 36px;
		border-radius: 999px;
		color: var(--ink);
		text-decoration: none;
		font-size: 18px;
	}
	a.arrow:hover {
		background: var(--card-2);
		color: var(--ink);
	}
	.arrow.off {
		color: var(--idle-ink);
	}
	.cur {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		padding: 0 8px;
		min-width: 130px;
		justify-content: center;
		white-space: nowrap;
	}
	.cur strong {
		font-family: var(--mono);
		font-size: 16px;
	}
</style>
