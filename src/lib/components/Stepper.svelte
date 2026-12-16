<script lang="ts">
	/** − n + instead of a number <select>; submits `name` like a select would */
	let {
		name,
		label,
		min = 1,
		max,
		value = $bindable(1),
		unit
	}: { name: string; label: string; min?: number; max: number; value?: number; unit?: (n: number) => string } = $props();
</script>

<div class="stepper" role="group" aria-label={label}>
	<span class="lbl">{label}</span>
	<button type="button" aria-label="{label}: weniger" disabled={value <= min} onclick={() => (value = Math.max(min, value - 1))}>−</button>
	<output aria-live="polite"><strong>{value}</strong>{#if unit}<span class="muted u">{unit(value)}</span>{/if}</output>
	<button type="button" aria-label="{label}: mehr" disabled={value >= max} onclick={() => (value = Math.min(max, value + 1))}>+</button>
	<input type="hidden" {name} {value} />
</div>

<style>
	.stepper {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.lbl {
		font-size: 13px;
		margin-right: 2px;
	}
	button {
		width: 40px;
		height: 40px;
		border-radius: 999px;
		border: 1px solid var(--field-line);
		background: var(--field);
		font-size: 18px;
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.u {
		margin-left: 4px;
	}
	output {
		min-width: 5.5em;
		text-align: center;
		white-space: nowrap;
	}
</style>
