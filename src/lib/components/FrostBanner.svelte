<script lang="ts">
	import { frostMessage, type FrostWarning } from '../rules/frost.ts';

	let { warning }: { warning: FrostWarning | null } = $props();
	const msg = $derived(warning ? frostMessage(warning) : null);
</script>

{#if msg}
	<div class="frost" role="alert">
		<span class="ico" aria-hidden="true">❄</span>
		<div>
			<b>{msg.title}</b>
			<p>{msg.body}</p>
		</div>
	</div>
{/if}

<style>
	.frost {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		padding: 12px 16px;
		margin-bottom: 14px;
		border-radius: 8px;
		background: #142131;
		border: 1px solid #35587a;
		color: var(--info-ink);
		font-size: 14px;
	}
	.ico {
		font-size: 20px;
		line-height: 1.2;
	}
	b {
		font-weight: 600;
	}
	p {
		margin: 2px 0 0;
	}
</style>
