<script lang="ts">
	import Modal from '../base/modal.svelte';

	type Props = {
		title: string;
		onResult?: (result: boolean) => Promise<void>;
	};

	let { title, onResult }: Props = $props();

	let modal: Modal;
	let loading = $state(false);

	export function open() {
		modal.open();
	}

	function handleResult(result: boolean) {
		return async function () {
			if (onResult) {
				try {
					loading = true;
					await onResult(result);
				} finally {
					loading = false;
				}
			}

			modal.close();
		};
	}
</script>

<Modal bind:this={modal} onClose={handleResult(false)}>
	<article class="flex flex-col gap-2">
		<p class="text-left">{title}</p>
		<footer class="flex items-center justify-end gap-2 border-t border-t-light-ui pt-2">
			<button disabled={loading} type="button" class="btn ghost" onclick={handleResult(false)}>
				Close
			</button>
			<button disabled={loading} type="button" class="btn" onclick={handleResult(true)}>
				Confirm
			</button>
		</footer>
	</article>
</Modal>
