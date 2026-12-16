<script lang="ts">
	import { enhance } from '$app/forms';
	import { BED_TYPE, SUN } from '../i18n/de.ts';
	import Choice from './Choice.svelte';

	const ROW_DIR_SHORT: [string, string][] = [
		['HORIZONTAL', '⇄ waagerecht'],
		['VERTICAL', '⇅ senkrecht']
	];
	const ROTATION_SHORT: [string, string][] = [
		['STRICT', 'Streng'],
		['WARN', 'Warnen'],
		['OFF', 'Aus']
	];

	interface BedValues {
		name: string;
		type: string;
		lengthCm: number;
		widthCm: number;
		xCm: number;
		yCm: number;
		rowDirection: string;
		rotationMode: string;
		sun: string;
		soilDe: string | null;
		notesDe: string | null;
	}

	let {
		bed,
		action,
		submitLabel = 'Speichern',
		errors = []
	}: { bed: BedValues; action: string; submitLabel?: string; errors?: string[] } = $props();

	const m = (cm: number) => String(cm / 100).replace('.', ',');
</script>

<form method="POST" {action} use:enhance class="form">
	{#if errors.length}
		<ul class="errors" role="alert">
			{#each errors as e, n (n)}<li>{e}</li>{/each}
		</ul>
	{/if}
	<label>Name <input name="name" required maxlength="60" value={bed.name} /></label>
	<Choice name="type" label="Typ" variant="chips" value={bed.type ?? 'FLAT'} options={Object.entries(BED_TYPE)} />
	<!-- Size and position are edited on the garden map (drag, resize handle, arrow keys) -->
	<input type="hidden" name="length" value={m(bed.lengthCm)} />
	<input type="hidden" name="width" value={m(bed.widthCm)} />
	<input type="hidden" name="x" value={m(bed.xCm)} />
	<input type="hidden" name="y" value={m(bed.yCm)} />
	<p class="muted">{m(bed.lengthCm)} m lang × {m(bed.widthCm)} m breit · Lage und Größe änderst du auf der Karte.</p>
	<Choice name="rowDirection" label="Reihenrichtung" value={bed.rowDirection ?? 'HORIZONTAL'} options={ROW_DIR_SHORT} />
	<Choice name="rotationMode" label="Fruchtfolge-Prüfung" value={bed.rotationMode ?? 'STRICT'} options={ROTATION_SHORT} />
	<p class="muted">Streng sperrt die gleiche Familie, Warnen zeigt nur Hinweise, Aus für Dauerkulturen und Töpfe.</p>
	<Choice name="sun" label="Sonne" value={bed.sun ?? 'FULL'} options={Object.entries(SUN)} />
	<label>Boden <input name="soil" maxlength="200" value={bed.soilDe ?? ''} placeholder="z. B. sandig, pH 6,8" /></label>
	<label>Notizen <textarea name="notes" rows="2" maxlength="1000">{bed.notesDe ?? ''}</textarea></label>
	<button class="btn primary" type="submit">{submitLabel}</button>
</form>

<style>
	.form {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 13px;
		font-weight: 600;
	}
	input,
	textarea {
		font-weight: 400;
		font-size: 15px;
		padding: 8px 10px;
		border: 1px solid var(--field-line);
		border-radius: 8px;
		background: var(--field);
		min-height: 40px;
	}
	p {
		margin: -4px 0 0;
	}
	.errors {
		background: var(--bad-bg);
		border: 1px solid var(--bad-line);
		border-radius: 8px;
		padding: 8px 12px 8px 28px;
		margin: 0;
		font-size: 14px;
	}
	button {
		align-self: flex-start;
	}
</style>
