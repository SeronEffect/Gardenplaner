<script lang="ts">
	/**
	 * Replaces a <select>: a radio group shown as segmented buttons (few, exclusive options)
	 * or wrapping chips (filters, longer lists). Being plain radios it submits like a select,
	 * works without JS and with the keyboard (arrow keys).
	 */
	let {
		name,
		label,
		options,
		value = $bindable(''),
		variant = 'segmented',
		hideLabel = false,
		onchange
	}: {
		name: string;
		label: string;
		options: [value: string | number, label: string, color?: string][];
		value?: string | number;
		variant?: 'segmented' | 'chips';
		hideLabel?: boolean;
		onchange?: (e: Event & { currentTarget: HTMLInputElement }) => void;
	} = $props();
</script>

<fieldset class="choice {variant}">
	<legend class:visually-hidden={hideLabel}>{label}</legend>
	<div class="opts">
		{#each options as [v, l, color] (v)}
			<label>
				<input type="radio" {name} value={String(v)} checked={String(value) === String(v)} onchange={(e) => { value = typeof v === 'number' ? Number(e.currentTarget.value) : e.currentTarget.value; onchange?.(e); }} />
				<span>{#if color}<i style:background={color}></i>{/if}{l}</span>
			</label>
		{/each}
	</div>
</fieldset>

<style>
	.choice {
		border: 0;
		margin: 0;
		padding: 0;
		min-width: 0;
		max-width: 100%;
	}
	legend {
		padding: 0;
		margin-bottom: 4px;
		font-size: 13px;
		font-weight: 600;
	}
	.opts {
		display: flex;
		flex-wrap: wrap;
	}
	label {
		position: relative;
	}
	input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
	}
	label span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 40px;
		padding: 6px 14px;
		font-size: 14px;
		cursor: pointer;
		white-space: nowrap;
		border: 1px solid var(--field-line);
		background: var(--field);
		color: var(--ink);
	}
	label span:hover {
		border-color: var(--muted);
	}
	input:checked + span {
		background: var(--good-bg);
		border-color: var(--good-line);
		color: var(--good-ink);
		font-weight: 600;
	}
	input:focus-visible + span {
		outline: 2px solid var(--green);
		outline-offset: 2px;
		position: relative;
	}
	i {
		width: 10px;
		height: 10px;
		border-radius: 3px;
		display: inline-block;
	}
	/* Segmented: one connected bar */
	.segmented .opts {
		flex-wrap: nowrap;
	}
	.segmented label {
		flex: 1 1 auto;
		display: flex;
	}
	.segmented label span {
		flex: 1;
		justify-content: center;
		border-radius: 0;
		margin-left: -1px;
	}
	.segmented label:first-child span {
		border-radius: 999px 0 0 999px;
		margin-left: 0;
	}
	.segmented label:last-child span {
		border-radius: 0 999px 999px 0;
	}
	.segmented input:checked + span {
		position: relative;
	}
	/* Chips: separate pills that wrap */
	.chips .opts {
		gap: 6px;
	}
	.chips label span {
		border-radius: 999px;
		min-height: 36px;
		font-size: 13px;
	}
	/* Phone: one swipeable row instead of many wrapped lines */
	@media (max-width: 600px) {
		.chips .opts {
			flex-wrap: nowrap;
			overflow-x: auto;
			padding-bottom: 4px;
		}
		label span {
			min-height: 44px;
		}
	}
</style>
