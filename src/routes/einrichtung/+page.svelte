<script lang="ts">
	import PlaceFields from '#lib/components/PlaceFields.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Einrichtung – Gardenplaner</title></svelte:head>

<main class="setup">
	<form method="POST" class="card">
		<h1>Gardenplaner einrichten</h1>
		<p class="muted">Einmalig: Passwort, Standort und Pflanzen. Passwort und Standort lassen sich später ändern.</p>

		<fieldset>
			<legend>Passwort</legend>
			<label for="pw">Neues Passwort (mindestens {data.minLength} Zeichen)</label>
			<input id="pw" name="password" type="password" autocomplete="new-password" minlength={data.minLength} required />
			<label for="pw2">Wiederholen</label>
			<input id="pw2" name="password2" type="password" autocomplete="new-password" minlength={data.minLength} required />
		</fieldset>

		<fieldset>
			<legend>Standort</legend>
			<p class="muted">Für Wetter und Frostwarnung. Es wird nur die Lage abgefragt, keine Daten gesendet.</p>
			<PlaceFields values={form} />
		</fieldset>

		<fieldset>
			<legend>Pflanzen</legend>
			<label class="check">
				<input type="checkbox" name="kartenpaket" checked={form?.kartenpaket ?? true} />
				Gardenplaner-Kartenpaket installieren (Gemüse, Kräuter, Obst – CC BY-NC-SA 4.0)
			</label>
			<p class="muted">Ohne Paket startest du leer und importierst eigene Pflanzen unter „Pflanzen“.</p>
		</fieldset>

		{#if form?.error}<p class="err" role="alert">{form.error}</p>{/if}
		<button class="btn primary" type="submit">Einrichten und starten</button>
	</form>
</main>

<style>
	.setup {
		min-height: 100vh;
		display: grid;
		place-items: center;
		padding: 16px;
		background: var(--bg);
	}
	.card {
		background: var(--card);
		border-radius: var(--radius);
		padding: 28px;
		width: min(480px, 100%);
		display: grid;
		gap: 14px;
	}
	h1 {
		font-size: 22px;
		margin: 0;
	}
	fieldset {
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 12px 14px;
		display: grid;
		gap: 8px;
	}
	legend {
		font-weight: 600;
		padding: 0 4px;
	}
	label {
		font-size: 13px;
		color: var(--muted);
	}
	input:not([type='checkbox']) {
		min-height: 44px;
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 8px 12px;
		font: inherit;
		width: 100%;
	}
	.check {
		display: flex;
		gap: 8px;
		align-items: center;
		font-size: 14px;
		color: inherit;
	}
	.muted {
		color: var(--muted);
		font-size: 13px;
		margin: 0;
	}
	.err {
		color: var(--bad-ink);
		margin: 0;
	}
	button {
		justify-content: center;
	}
</style>
