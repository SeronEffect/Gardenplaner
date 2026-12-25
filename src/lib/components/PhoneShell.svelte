<script lang="ts">
	// Phone (≤ 800 px): Material 3 top app bar with ⋮ menu, navigation bar with five tabs, FAB menu (issues #39, #44).
	// Both menus are native popovers: Esc, tap outside and focus return come from the browser.
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	let { logout }: { logout: Snippet } = $props();

	// Material Symbols (Apache 2.0), 24 px
	const TABS = [
		{ href: '/garten', label: 'Heute', icon: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z' },
		{ href: '/kalender', label: 'Kalender', icon: 'M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10z' },
		{ href: '/gartenplan', label: 'Beete', icon: 'M3 3h8v8H3V3zm10 0h8v8h-8V3zM3 13h8v8H3v-8zm10 0h8v8h-8v-8z' },
		{
			href: '/pflanzen',
			label: 'Pflanzen',
			icon: 'M12 22c4.97 0 9-4.03 9-9-4.97 0-9 4.03-9 9zM5.6 10.25a2.5 2.5 0 0 0 3.92 2.06l-.02.19a2.5 2.5 0 0 0 5 0l-.02-.19A2.5 2.5 0 1 0 15.86 8a2.5 2.5 0 1 0-2.86-4.06 2.5 2.5 0 0 0-5 0A2.5 2.5 0 1 0 5.6 10.25zM12 5.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 13c0 4.97 4.03 9 9 9 0-4.97-4.03-9-9-9z'
		},
		{ href: '/tagebuch', label: 'Tagebuch', icon: 'M18 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM6 4h5v8l-2.5-1.5L6 12V4z' }
	];
	const MORE = [
		{ href: '/', label: 'Übersicht' },
		{ href: '/saison', label: 'Saison' },
		{ href: '/saisonplanung', label: 'Saisonplanung' },
		{ href: '/saisonplanung/einkaufsliste', label: 'Einkaufsliste' }
	];
	/** Each opens the existing form of that page; the pages react to the hash */
	const ADD = [
		{ href: '/garten#notiz', label: 'Notiz' },
		{ href: '/tagebuch#ernte', label: 'Ernte eintragen' },
		{ href: '/kalender#aufgabe', label: 'Eigene Aufgabe' }
	];

	const path = $derived(page.url.pathname);
	/** Section of the current page; the longest match wins (Einkaufsliste before Saisonplanung) */
	const current = $derived(
		[...TABS, ...MORE].findLast((s) => path === s.href || (s.href !== '/' && path.startsWith(s.href + '/')))
	);
	const title = $derived(page.error ? 'Gardenplaner' : (page.data.title ?? current?.label ?? 'Gardenplaner'));
	const back = $derived.by(() => {
		if (page.error) return null;
		const jahr = page.url.searchParams.get('jahr');
		const q = jahr ? `?jahr=${jahr}` : '';
		if (page.params.pid) return `/gartenplan/beet/${page.params.id}${q}`;
		if (page.params.id) return `/gartenplan${q}`;
		return page.params.slug ? '/pflanzen' : null;
	});

	let addOpen = $state(false);
	const close = (e: MouseEvent) => (e.currentTarget as HTMLElement).closest<HTMLElement>('[popover]')?.hidePopover();
	/** goto instead of the plain link: on the same page a #link would not run the page's afterNavigate */
	function add(e: MouseEvent & { currentTarget: HTMLAnchorElement }) {
		e.preventDefault();
		close(e);
		goto(e.currentTarget.href, { replaceState: e.currentTarget.pathname === path });
	}
</script>

{#snippet icon(d: string)}<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path {d} /></svg>{/snippet}

<header class="bar phone-only">
	{#if back}
		<a class="ib" href={back} aria-label="Zurück">{@render icon('M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z')}</a>
	{/if}
	<!-- Error pages bring their own h1 -->
	<svelte:element this={page.error ? 'span' : 'h1'} class="title">{title}</svelte:element>
	<button class="ib" type="button" popovertarget="mehr-menu" aria-label="Weitere Seiten">
		{@render icon('M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z')}
	</button>
	<nav id="mehr-menu" class="menu" popover aria-label="Weitere Seiten">
		{#each MORE as s (s.href)}
			<a href={s.href} aria-current={s === current ? 'page' : undefined} onclick={close}>{s.label}</a>
		{/each}
		{@render logout()}
	</nav>
</header>

<nav class="tabs phone-only" aria-label="Hauptnavigation">
	{#each TABS as s (s.href)}
		<a href={s.href} aria-current={s === current ? 'page' : undefined}><span class="pill">{@render icon(s.icon)}</span>{s.label}</a>
	{/each}
</nav>

<button class="fab phone-only" class:open={addOpen} type="button" popovertarget="neu-menu" aria-label="Neu eintragen">
	{@render icon('M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z')}
</button>
<nav id="neu-menu" class="add" popover aria-label="Neu eintragen" ontoggle={(e) => (addOpen = e.newState === 'open')}>
	{#each ADD as a (a.href)}<a href={a.href} onclick={add}>{a.label}</a>{/each}
</nav>

<style>
	.bar {
		position: sticky;
		top: 0;
		z-index: 10;
		height: 64px;
		flex: none;
		display: flex;
		align-items: center;
		padding: 0 4px;
		background: var(--bg);
	}
	.title {
		flex: 1;
		min-width: 0;
		padding-left: 12px;
		font-size: 22px;
		font-weight: 400;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ib {
		width: 48px;
		height: 48px;
		flex: none;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--ink);
		cursor: pointer;
	}
	.ib + .title {
		padding-left: 4px;
	}
	[popover] {
		position: fixed;
		inset: auto;
		margin: 0;
		border: 0;
		color: var(--ink);
	}
	.menu {
		top: 56px;
		right: 8px;
		min-width: 200px;
		padding: 8px 0;
		border-radius: 4px;
		background: var(--card-2);
		box-shadow: 0 4px 16px rgb(0 0 0 / 0.5);
	}
	.menu a,
	.menu :global(button) {
		display: flex;
		align-items: center;
		width: 100%;
		min-height: 48px;
		padding: 0 16px;
		font-size: 15px;
		text-align: left;
		text-decoration: none;
		color: var(--ink);
		background: none;
		border: 0;
		cursor: pointer;
	}
	.menu a[aria-current] {
		background: var(--good-bg);
		color: var(--good-ink);
	}
	.menu :global(form) {
		margin: 8px 0 0;
		padding-top: 8px;
		border-top: 1px solid var(--line);
	}
	.tabs {
		position: fixed;
		inset: auto 0 0;
		z-index: 10;
		height: 80px;
		display: flex;
		background: var(--card-2);
	}
	.tabs a {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		padding-top: 12px;
		font-size: 12px;
		color: var(--muted);
		text-decoration: none;
	}
	.pill {
		width: min(64px, 100%);
		height: 32px;
		border-radius: 16px;
		display: grid;
		place-items: center;
	}
	.tabs a[aria-current] {
		color: var(--ink);
		font-weight: 600;
	}
	.tabs a[aria-current] .pill {
		background: var(--good-bg);
		color: var(--green);
	}
	.fab {
		position: fixed;
		right: 16px;
		bottom: 96px;
		z-index: 10;
		width: 56px;
		height: 56px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 16px;
		background: var(--green);
		color: var(--on-accent);
		box-shadow: 0 3px 8px rgb(0 0 0 / 0.6);
		cursor: pointer;
	}
	.fab.open {
		transform: rotate(45deg);
	}
	.add {
		right: 16px;
		bottom: 168px;
		padding: 0;
		background: none;
		overflow: visible;
	}
	.add:popover-open {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 12px;
	}
	.add a {
		display: flex;
		align-items: center;
		min-height: 48px;
		padding: 0 20px;
		border-radius: 16px;
		background: var(--card-2);
		color: var(--ink);
		text-decoration: none;
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.5);
	}
	@media (prefers-reduced-motion: no-preference) {
		.fab {
			transition: transform 0.2s;
		}
	}
</style>
