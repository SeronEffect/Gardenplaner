<script lang="ts">
	// PROTOTYPE switcher. Variant lives in ?variant= and localStorage (so it survives navigation). Dev builds only.
	let { variants, current = $bindable() }: { variants: Record<string, string>; current: string } = $props();
	const keys = Object.keys(variants);
	function go(step: number) {
		current = keys[(keys.indexOf(current) + step + keys.length) % keys.length];
		localStorage.setItem('proto-variant', current);
		const u = new URL(location.href);
		u.searchParams.set('variant', current);
		history.replaceState(history.state, '', u);
	}
	$effect(() => {
		const onKey = (e: KeyboardEvent) => {
			if ((e.target as HTMLElement).closest('input, textarea, [contenteditable]')) return;
			if (e.key === 'ArrowLeft') go(-1);
			if (e.key === 'ArrowRight') go(1);
		};
		addEventListener('keydown', onKey);
		return () => removeEventListener('keydown', onKey);
	});
</script>

<div class="sw">
	<button onclick={() => go(-1)} aria-label="Vorige Variante">‹</button>
	<span>{current} ({variants[current]})</span>
	<button onclick={() => go(1)} aria-label="Nächste Variante">›</button>
</div>

<style>
	.sw { position: fixed; top: 72px; left: 50%; transform: translateX(-50%); z-index: 99; display: flex; align-items: center; gap: 4px; padding: 2px; background: #ff3cac; color: #fff; border-radius: 999px; font: 600 12px var(--mono); box-shadow: 0 2px 8px #000a; white-space: nowrap; }
	.sw button { background: none; border: 0; color: #fff; font-size: 18px; width: 30px; height: 28px; }
</style>
