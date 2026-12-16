<script lang="ts">
	import type { PageProps } from './$types';
	let { form }: PageProps = $props();
</script>

<div class="empty">
	<p>Wähle eine Pflanze aus, um ihre Pflanzenkarte zu sehen.</p>
</div>

<section class="import">
	<h2>Pflanzen importieren</h2>
	<p>
		Eigene Pflanzen oder Pakete anderer als JSON-Datei im offenen
		<a href="https://github.com/SeronEffect/gardenplaner/blob/main/docs/Pflanzenformat.md">Pflanzenformat</a>. Pflanzen
		mit gleichem Kürzel (<code>slug</code>) werden überschrieben.
		<a href="/pflanzen/kartenpaket.json" download>Unser Kartenpaket herunterladen</a> (Vorlage).
	</p>
	<form method="POST" action="?/importieren" enctype="multipart/form-data">
		<label for="paket">Pflanzenpaket (.json)</label>
		<input id="paket" name="paket" type="file" accept=".json,application/json" required />
		<button class="btn" type="submit">Importieren</button>
	</form>
	{#if form?.importError}<p class="err" role="alert">{form.importError}</p>{/if}
	{#if form?.imported}<p role="status">{form.imported}</p>{/if}
</section>

<style>
	.empty {
		border: 2px dashed var(--line);
		border-radius: 14px;
		padding: 48px 24px;
		text-align: center;
		color: var(--muted);
	}
	.import {
		margin-top: 24px;
		background: var(--card);
		border-radius: var(--radius);
		padding: 20px;
	}
	.import h2 {
		font-size: 18px;
		margin: 0 0 8px;
	}
	.import form {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		align-items: center;
		margin-top: 12px;
	}
	.err {
		color: var(--bad-ink);
	}
</style>
