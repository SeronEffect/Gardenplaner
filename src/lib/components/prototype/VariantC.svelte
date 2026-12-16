<script lang="ts">
	// Variant C „Schublade“: no bottom bar. Top app bar with menu button → modal navigation drawer, grouped
	// by situation (Im Garten / Planen / Wissen). Extended FAB „Notiz“ as the one quick action.
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import { I } from './icons.ts';
	import { SECTIONS as S, isActive } from './nav.ts';
	const groups = [
		{ name: 'Im Garten', items: [S.heute, S.kalender, S.tagebuch] },
		{ name: 'Planen', items: [S.uebersicht, S.beete, S.saison, S.planung, S.einkauf] },
		{ name: 'Wissen', items: [S.pflanzen] }
	];
	let open = $state(false);
	const title = $derived(groups.flatMap((g) => g.items).find((s) => isActive(page.url.pathname, s.href))?.label ?? 'Gardenplaner');
	$effect(() => {
		page.url.pathname;
		open = false;
	});
</script>

<header class="bar">
	<button class="ib" aria-label="Menü" aria-expanded={open} onclick={() => (open = true)}><Icon d={I.mehr} /></button>
	<span class="t">{title}</span>
</header>

{#if open}
	<button class="scrim" aria-label="Schließen" onclick={() => (open = false)}></button>
	<nav class="drawer" aria-label="Hauptnavigation">
		<p class="brand">gardenplaner_</p>
		{#each groups as g (g.name)}
			<p class="h">{g.name}</p>
			{#each g.items as s (s.href)}
				{@const on = isActive(page.url.pathname, s.href)}
				<a href={s.href} class:on aria-current={on ? 'page' : undefined}><Icon d={s.icon} />{s.label}</a>
			{/each}
		{/each}
		<hr /><a href="/abmelden" data-sveltekit-reload>Abmelden</a>
	</nav>
{/if}

{#if !page.url.pathname.startsWith('/garten')}
	<a class="efab" href="/garten#g-note"><Icon d={I.plus} />Notiz</a>
{/if}

<style>
	.bar { position: sticky; top: 0; z-index: 20; height: 64px; display: flex; align-items: center; gap: 4px; padding: 0 4px; background: rgb(15 20 17 / .95); }
	.t { font-size: 22px; }
	.ib { width: 48px; height: 48px; border: 0; background: none; color: var(--ink); border-radius: 50%; }
	.scrim { position: fixed; inset: 0; z-index: 30; background: #0009; border: 0; }
	.drawer { position: fixed; top: 0; bottom: 0; left: 0; width: 300px; z-index: 31; background: var(--card-2); border-radius: 0 16px 16px 0; padding: 12px; overflow-y: auto; }
	.brand { font-family: var(--mono); color: var(--green); padding: 12px 16px; margin: 0; }
	.h { font-size: 13px; color: var(--muted); padding: 16px 16px 6px; margin: 0; }
	.drawer a { display: flex; align-items: center; gap: 12px; height: 56px; padding: 0 16px; border-radius: 28px; color: var(--ink); text-decoration: none; }
	.drawer a.on { background: var(--good-bg); color: var(--green); font-weight: 600; }
	.drawer hr { border: 0; border-top: 1px solid var(--line); margin: 8px 16px; }
	.efab { position: fixed; right: 16px; bottom: 24px; z-index: 20; display: flex; align-items: center; gap: 8px; height: 56px; padding: 0 20px 0 16px; border-radius: 16px; background: var(--green); color: var(--on-accent); text-decoration: none; font-weight: 600; box-shadow: 0 3px 8px #0009; }
	:global(.main) { padding-bottom: 96px !important; }
</style>
