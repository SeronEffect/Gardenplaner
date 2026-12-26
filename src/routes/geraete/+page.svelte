<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const qr = $derived(form && 'qr' in form ? form : null);
	/** Newest device when the code was made: a newer one means that the phone is paired */
	let before = $state(0);
	const newest = $derived(Math.max(0, ...data.devices.map((d) => d.id)));
	const paired = $derived(qr !== null && newest > before);
	const date = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Berlin' });

	// While the QR code is shown, watch for the phone
	$effect(() => {
		if (!qr || paired) return;
		const timer = setInterval(() => invalidateAll(), 3000);
		return () => clearInterval(timer);
	});
</script>

<svelte:head><title>Gekoppelte Geräte – Gardenplaner</title></svelte:head>

<h1 class="desktop-only">Gekoppelte Geräte</h1>

<section class="card" aria-labelledby="d-new">
	<h2 id="d-new">Handy koppeln</h2>
	{#if qr && paired}
		<p class="ok" role="status">✓ {data.devices.find((d) => d.id === newest)?.name} ist gekoppelt.</p>
	{:else}
		{#if qr}
			<p>In der Gardenplaner-App <b>QR-Code scannen</b> wählen und das Handy hierauf richten.</p>
			<div class="qr" role="img" aria-label="QR-Code zum Koppeln">{@html qr.qr}</div>
			<p class="muted">Gilt {qr.minutes} Minuten und für ein Gerät. Adresse: {qr.address}</p>
		{/if}
		<form
			method="POST"
			action="?/code"
			use:enhance={() => {
				before = newest;
				return ({ update }) => update({ reset: false });
			}}
		>
			<label for="address">Adresse, unter der dein Handy den Gardenplaner erreicht</label>
			<input id="address" name="address" value={form && 'address' in form ? form.address : data.address} placeholder="http://192.168.178.20:3000" autocomplete="off" required />
			{#if form && 'error' in form}<p class="err" role="alert">{form.error}</p>{/if}
			<button class="btn primary" type="submit">{qr ? 'Neuen QR-Code anzeigen' : 'QR-Code anzeigen'}</button>
		</form>
	{/if}
</section>

<section class="card" aria-labelledby="d-list">
	<h2 id="d-list">Geräte</h2>
	{#if data.devices.length}
		<ul>
			{#each data.devices as d (d.id)}
				<li>
					<div>
						<b>{d.name}</b>{#if d.id === data.thisDevice}&nbsp;(dieses Gerät){/if}
						<span class="muted">Zuletzt genutzt: {date.format(d.lastUsedAt)}</span>
					</div>
					<form method="POST" action="?/widerrufen" use:enhance>
						<input type="hidden" name="id" value={d.id} />
						<button class="btn" type="submit" aria-label="{d.name} widerrufen">Widerrufen</button>
					</form>
				</li>
			{/each}
		</ul>
		<p class="muted">Nach dem Widerrufen kommt das Gerät nicht mehr an deinen Garten. Was es schon geladen hat, bleibt dort, bis die App den Server wieder erreicht.</p>
	{:else}
		<p class="muted">Noch kein Gerät gekoppelt.</p>
	{/if}
</section>

<style>
	h1 {
		font-size: 20px;
		margin-bottom: 14px;
	}
	h2 {
		font-size: 16px;
		margin-bottom: 8px;
	}
	.card {
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		padding: 14px 16px;
		margin-bottom: 14px;
		max-width: 720px;
	}
	.qr {
		width: min(260px, 100%);
		border-radius: 8px;
		overflow: hidden;
		margin: 10px 0;
	}
	.qr :global(svg) {
		display: block;
	}
	label {
		display: block;
		font-size: 13px;
		color: var(--muted);
		margin-bottom: 4px;
	}
	input:not([type='hidden']) {
		width: min(420px, 100%);
		min-height: 44px;
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 8px 12px;
		font: inherit;
		background: var(--field);
	}
	.card > form .btn {
		display: flex;
		margin-top: 10px;
	}
	ul {
		list-style: none;
		margin: 0 0 10px;
		padding: 0;
	}
	li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		padding: 8px 0;
		border-top: 1px solid var(--line-soft);
	}
	li:first-child {
		border-top: 0;
	}
	li span {
		display: block;
		font-size: 13px;
	}
	.ok {
		color: var(--good-ink);
	}
	.err {
		color: var(--bad-ink);
		margin: 6px 0 0;
	}
</style>
