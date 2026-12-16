<script lang="ts">
	// Variant A „Fünf Tabs“: M3 bottom navigation bar + top app bar with overflow menu + FAB menu.
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import { I } from './icons.ts';
	import { SECTIONS as S, ACTIONS, isActive } from './nav.ts';
	const tabs = [S.heute, S.kalender, S.beete, S.pflanzen, S.tagebuch];
	const overflow = [S.uebersicht, S.saison, S.planung, S.einkauf];
	let menu = $state(false);
	let fab = $state(false);
	const title = $derived(
		[...tabs, ...overflow].find((s) => isActive(page.url.pathname, s.href))?.label ?? 'Gardenplaner'
	);
	$effect(() => {
		page.url.pathname;
		menu = fab = false;
	});
</script>

<header class="bar">
	<span class="t">{title}</span>
	<button class="ib" aria-label="Mehr" aria-expanded={menu} onclick={() => (menu = !menu)}><Icon d={I.punkte} /></button>
	{#if menu}
		<div class="menu" role="menu">
			{#each overflow as s (s.href)}<a role="menuitem" href={s.href}>{s.label}</a>{/each}
			<hr /><a role="menuitem" href="/abmelden" data-sveltekit-reload>Abmelden</a>
		</div>
	{/if}
</header>

<div class="fabwrap">
	{#if fab}
		{#each ACTIONS as a (a.href)}<a class="mini" href={a.href}>{a.label}</a>{/each}
	{/if}
	<button class="fab" aria-label="Neu" aria-expanded={fab} onclick={() => (fab = !fab)} class:open={fab}><Icon d={I.plus} /></button>
</div>

<nav class="nb" aria-label="Hauptnavigation">
	{#each tabs as s (s.href)}
		{@const on = isActive(page.url.pathname, s.href)}
		<a href={s.href} class:on aria-current={on ? 'page' : undefined}><span class="pill"><Icon d={s.icon} /></span>{s.label}</a>
	{/each}
</nav>

<style>
	.bar { position: sticky; top: 0; z-index: 20; height: 64px; display: flex; align-items: center; padding: 0 4px 0 16px; background: var(--bg); }
	.t { flex: 1; font-size: 22px; }
	.ib { width: 48px; height: 48px; border: 0; background: none; color: var(--ink); border-radius: 50%; }
	.menu { position: absolute; right: 8px; top: 56px; background: var(--card-2); border-radius: 4px; padding: 8px 0; min-width: 200px; box-shadow: 0 4px 16px #0008; display: flex; flex-direction: column; }
	.menu a { color: var(--ink); text-decoration: none; padding: 12px 16px; }
	.menu hr { border: 0; border-top: 1px solid var(--line); margin: 4px 0; width: 100%; }
	.nb { position: fixed; bottom: 0; left: 0; right: 0; z-index: 20; height: 80px; display: flex; background: var(--card-2); }
	.nb a { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; padding-top: 12px; font-size: 12px; color: var(--muted); text-decoration: none; }
	.pill { width: 64px; height: 32px; border-radius: 16px; display: grid; place-items: center; }
	.nb a.on { color: var(--ink); font-weight: 600; }
	.nb a.on .pill { background: var(--good-bg); color: var(--green); }
	.fabwrap { position: fixed; right: 16px; bottom: 96px; z-index: 21; display: flex; flex-direction: column; align-items: flex-end; gap: 12px; }
	.fab { width: 56px; height: 56px; border-radius: 16px; border: 0; background: var(--green); color: var(--on-accent); box-shadow: 0 3px 8px #0009; transition: transform .2s; }
	.fab.open { transform: rotate(45deg); }
	.mini { background: var(--card-2); color: var(--ink); text-decoration: none; padding: 12px 20px; border-radius: 16px; box-shadow: 0 2px 6px #0008; }
	:global(.main) { padding-bottom: 168px !important; }
</style>
