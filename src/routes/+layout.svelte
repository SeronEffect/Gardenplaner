<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { NAV } from '#lib/i18n/de.ts';
	import type { LayoutProps } from './$types';
	// PROTOTYPE (Karte #39, M3-Handyansichten): phone navigation variants, dev builds only. Throwaway branch.
	import { dev } from '$app/environment';
	import PrototypeSwitcher from '#lib/components/prototype/PrototypeSwitcher.svelte';
	import VariantA from '#lib/components/prototype/VariantA.svelte';
	import VariantB from '#lib/components/prototype/VariantB.svelte';
	import VariantC from '#lib/components/prototype/VariantC.svelte';
	const VARIANTS = { '0': 'Ist-Zustand', A: 'Fünf Tabs', B: 'Heute zuerst', C: 'Schublade' };
	let variant = $state('0');
	$effect(() => {
		const v = page.url.searchParams.get('variant') ?? localStorage.getItem('proto-variant');
		if (v && v in VARIANTS) variant = v;
	});

	let { children, data }: LayoutProps = $props();

	// Only the phases that are built so far are reachable
	const BUILT_PHASE = 6;
	const bare = $derived(page.url.pathname === '/anmelden' || page.url.pathname === '/einrichtung');

	// First visit: the page was loaded before the service worker took over → let it store this page
	$effect(() => {
		if (!('serviceWorker' in navigator) || navigator.serviceWorker.controller) return;
		navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ cache: location.href }));
	});

	// Offline hint for the installed app (spec §4.11)
	let online = $state(true);
	$effect(() => {
		const update = () => (online = navigator.onLine);
		update();
		addEventListener('online', update);
		addEventListener('offline', update);
		return () => {
			removeEventListener('online', update);
			removeEventListener('offline', update);
		};
	});
	const active = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname === href || page.url.pathname.startsWith(href + '/');
</script>

<svelte:head>
	<title>Gardenplaner</title>
</svelte:head>

{#if bare}
	{@render children()}
{:else}
<div class="app" class:proto={dev && variant !== '0'}>
	{#if dev}
		<PrototypeSwitcher variants={VARIANTS} bind:current={variant} />
		{#if variant === 'A'}<VariantA />{:else if variant === 'B'}<VariantB />{:else if variant === 'C'}<VariantC />{/if}
	{/if}
	<header class="top">
		<a class="brand" href="/">gardenplaner<span aria-hidden="true">_</span></a>
		<nav aria-label="Hauptnavigation">
			{#each NAV as item (item.href)}
				{#if item.phase <= BUILT_PHASE}
					<a href={item.href} class:on={active(item.href)} aria-current={active(item.href) ? 'page' : undefined}
						>{item.label}</a
					>
				{:else}
					<span class="soon" title="Kommt in Phase {item.phase}">{item.label}<small>P{item.phase}</small></span>
				{/if}
			{/each}
		</nav>
		{#if data.loggedIn}
			<form method="POST" action="/abmelden" class="logout" onsubmit={() => navigator.serviceWorker?.controller?.postMessage('logout')}><button type="submit">Abmelden</button></form>
		{/if}
	</header>
	<main class="main">
		{#if !online}
			<p class="note offline" role="status">Offline – du siehst den zuletzt geladenen Stand. Änderungen werden nicht gespeichert.</p>
		{/if}
		{@render children()}
	</main>
</div>
{/if}

<style>
	.app {
		min-height: 100vh;
		display: flex;
		flex-direction: column;
		isolation: isolate; /* keeps the ::before layer above the body background */
	}
	/* Greenhouse at dusk (static/img, 17 KB, 2400 px, precached by the service worker); fixed layer so it doesn't scroll.
	   Anchored bottom right so the greenhouse stays in view on narrow phones. */
	.proto .top {
		display: none;
	}
	.app::before {
		content: '';
		position: fixed;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		background: url('/img/hintergrund-daemmerung.webp') 75% 100% / cover no-repeat var(--bg);
	}
	@media print {
		.app::before {
			display: none;
		}
	}
	.top {
		position: sticky;
		top: 0;
		z-index: 10;
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 8px 24px;
		background: rgb(15 20 17 / 0.92);
		backdrop-filter: blur(8px);
		border-bottom: 1px solid var(--line);
	}
	.brand {
		font-family: var(--mono);
		color: var(--green);
		text-decoration: none;
		font-size: 15px;
		padding: 8px 0;
		white-space: nowrap;
	}
	.brand span {
		animation: blink 1.2s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.brand span {
			animation: none;
		}
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
		flex: 1;
		min-width: 0;
	}
	nav a,
	.soon {
		color: var(--muted);
		text-decoration: none;
		padding: 8px 12px;
		border-radius: 6px;
		font-size: 14px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 36px;
		white-space: nowrap;
	}
	nav a:hover {
		color: var(--ink);
		background: var(--card);
	}
	nav a.on {
		background: var(--card-2);
		color: var(--ink);
		font-weight: 500;
	}
	.soon {
		color: var(--idle-ink);
		cursor: default;
	}
	.soon small {
		font-family: var(--mono);
		font-size: 10px;
		border: 1px solid var(--line);
		border-radius: 4px;
		padding: 0 4px;
	}
	.main {
		flex: 1;
		width: 100%;
		max-width: 1440px;
		margin: 0 auto;
		padding: 24px;
		min-width: 0;
	}
	.note {
		margin: 0 0 16px;
		padding: 10px 14px;
		border-radius: 8px;
		background: var(--warn-bg);
		border: 1px solid var(--warn-line);
		color: var(--warn-ink);
		font-size: 13px;
	}
	.note.offline {
		background: #142030;
		border-color: #2f4a6b;
		color: var(--info-ink);
	}
	.logout button {
		background: none;
		border: 0;
		color: var(--muted);
		padding: 8px 10px;
		cursor: pointer;
		min-height: 36px;
		white-space: nowrap;
	}
	.logout button:hover {
		color: var(--ink);
	}

	@media (max-width: 800px) {
		.top {
			padding: 4px 8px;
			gap: 8px;
		}
		nav {
			flex-wrap: nowrap;
			overflow-x: auto;
			scrollbar-width: none;
		}
		/* Phone: only show what is usable */
		.soon {
			display: none;
		}
		.main {
			padding: 16px 12px;
		}
	}
</style>
