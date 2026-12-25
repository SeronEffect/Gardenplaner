<script lang="ts">
	// Place or coordinates; read on the server by readPlace (geocode.ts)
	let { values }: { values?: { ort?: string; lat?: string; lon?: string } | null } = $props();
</script>

<label for="ort">Ort oder Postleitzahl</label>
<input id="ort" name="ort" autocomplete="postal-code" value={values?.ort ?? ''} />
<details open={Boolean(values?.lat || values?.lon)}>
	<summary>Oder Koordinaten eingeben</summary>
	<div class="coords">
		<label>Breite <input name="lat" inputmode="decimal" placeholder="52,27" value={values?.lat ?? ''} /></label>
		<label>Länge <input name="lon" inputmode="decimal" placeholder="10,52" value={values?.lon ?? ''} /></label>
	</div>
</details>

<style>
	label {
		font-size: 13px;
		color: var(--muted);
	}
	input {
		min-height: 44px;
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 8px 12px;
		font: inherit;
		width: 100%;
	}
	.coords {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 8px;
	}
</style>
