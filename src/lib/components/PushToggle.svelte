<script lang="ts">
	// Push reminders only in the installed phone app (display-mode standalone), not in the browser tab.
	type State = 'hidden' | 'off' | 'on' | 'denied' | 'busy';
	let status = $state<State>('hidden');
	let note = $state('');

	async function registration() {
		return navigator.serviceWorker.ready;
	}

	$effect(() => {
		const app = matchMedia('(display-mode: standalone)').matches;
		if (!app || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
		if (Notification.permission === 'denied') {
			status = 'denied';
			return;
		}
		registration()
			.then((r) => r.pushManager.getSubscription())
			.then((s) => (status = s ? 'on' : 'off'));
	});

	async function enable() {
		status = 'busy';
		note = '';
		try {
			if ((await Notification.requestPermission()) !== 'granted') {
				status = Notification.permission === 'denied' ? 'denied' : 'off';
				return;
			}
			const { publicKey } = await (await fetch('/api/push')).json();
			const sub = await (await registration()).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
			const res = await fetch('/api/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub) });
			if (!res.ok) throw new Error(String(res.status));
			status = 'on';
		} catch (err) {
			status = 'off';
			note = `Einschalten hat nicht geklappt (${(err as Error).message}).`;
		}
	}

	async function disable() {
		status = 'busy';
		const sub = await (await registration()).pushManager.getSubscription();
		if (sub) {
			await fetch('/api/push', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
			await sub.unsubscribe();
		}
		status = 'off';
		note = '';
	}

	async function test() {
		const { sent } = await (await fetch('/api/push/test', { method: 'POST' })).json();
		note = sent ? 'Test gesendet.' : 'Kein Gerät angemeldet.';
	}
</script>

{#if status !== 'hidden'}
	<section class="card push" aria-labelledby="push-h">
		<h2 id="push-h">Benachrichtigungen</h2>
		{#if status === 'denied'}
			<p class="muted">Für diese App blockiert. Erlauben in den Android-Einstellungen unter Apps → Garten → Benachrichtigungen.</p>
		{:else}
			<p class="muted">Morgens die Aufgaben des Tages, abends eine Warnung bei Frost.</p>
			<div class="row">
				{#if status === 'on'}
					<span class="chip on">An</span>
					<button class="btn" type="button" onclick={test}>Test senden</button>
					<button class="btn" type="button" onclick={disable}>Ausschalten</button>
				{:else}
					<button class="btn primary" type="button" disabled={status === 'busy'} onclick={enable}>Einschalten</button>
				{/if}
			</div>
		{/if}
		{#if note}<p class="muted" role="status">{note}</p>{/if}
	</section>
{/if}

<style>
	.push {
		padding: 14px 16px;
		margin-bottom: 14px;
		max-width: 720px;
	}
	h2 {
		font-size: 16px;
		margin-bottom: 6px;
	}
	.row {
		display: flex;
		gap: 10px;
		align-items: center;
		flex-wrap: wrap;
		margin-top: 8px;
	}
	.on {
		color: var(--good-ink);
		border-color: var(--good-line);
	}
	p {
		margin: 0;
	}
</style>
