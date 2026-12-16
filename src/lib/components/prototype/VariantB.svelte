<script lang="ts">
	// Variant B „Heute zuerst“: only 3 tabs (Heute / Garten / Mehr). „Mehr“ opens a bottom sheet with a tile grid.
	// No FAB: the note form is on „Heute“ anyway.
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import { I } from './icons.ts';
	import { SECTIONS as S, isActive } from './nav.ts';
	const more = [S.kalender, S.pflanzen, S.tagebuch, S.saison, S.planung, S.einkauf];
	let sheet = $state(false);
	const onMore = $derived(more.some((s) => isActive(page.url.pathname, s.href)));
	const onGarten = $derived(isActive(page.url.pathname, '/gartenplan') || page.url.pathname === '/');
	$effect(() => {
		page.url.pathname;
		sheet = false;
	});
</script>

{#if sheet}
	<button class="scrim" aria-label="Schließen" onclick={() => (sheet = false)}></button>
	<div class="sheet" role="dialog" aria-label="Mehr">
		<div class="handle"></div>
		<div class="grid">
			{#each more as s (s.href)}<a href={s.href}><Icon d={s.icon} />{s.label}</a>{/each}
			<a href="/abmelden" data-sveltekit-reload><Icon d={I.punkte} />Abmelden</a>
		</div>
	</div>
{/if}

<nav class="nb" aria-label="Hauptnavigation">
	<a href="/garten" class:on={isActive(page.url.pathname, '/garten')}><Icon d={I.heute} /><b>Heute</b></a>
	<a href="/gartenplan" class:on={onGarten}><Icon d={I.beete} /><b>Garten</b></a>
	<button class:on={onMore || sheet} onclick={() => (sheet = !sheet)} aria-expanded={sheet}><Icon d={I.mehr} /><b>Mehr</b></button>
</nav>

<style>
	.nb { position: fixed; bottom: 12px; left: 12px; right: 12px; z-index: 20; display: flex; gap: 8px; padding: 8px; background: rgb(27 36 30 / .96); border: 1px solid var(--line); border-radius: 28px; box-shadow: 0 6px 20px #000a; }
	.nb a, .nb button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; height: 52px; border-radius: 22px; border: 0; background: none; color: var(--muted); text-decoration: none; font: inherit; font-size: 15px; }
	.nb .on { background: var(--green); color: var(--on-accent); }
	.scrim { position: fixed; inset: 0; z-index: 30; background: #0009; border: 0; }
	.sheet { position: fixed; left: 0; right: 0; bottom: 0; z-index: 31; background: var(--card-2); border-radius: 28px 28px 0 0; padding: 8px 16px 32px; }
	.handle { width: 32px; height: 4px; border-radius: 2px; background: var(--idle); margin: 8px auto 20px; }
	.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
	.grid a { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 18px 4px; border-radius: 16px; background: var(--card); color: var(--ink); text-decoration: none; font-size: 13px; text-align: center; }
	:global(.main) { padding-bottom: 110px !important; }
</style>
