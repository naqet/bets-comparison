<script lang="ts">
	import { X } from 'lucide-svelte';
	import type { Snippet } from 'svelte';

	type Props = {
		children: Snippet;
		title?: string;
		onClose?: () => void;
	};

	const { title, children, onClose }: Props = $props();
	let dialogElement: HTMLDialogElement;

	export function open() {
		dialogElement?.showModal();
	}

	export function close() {
		dialogElement?.close();
	}
</script>

<dialog
	bind:this={dialogElement}
	onclose={onClose}
	class="m-auto h-full w-full place-items-center bg-transparent backdrop:bg-base-800/60 open:grid"
>
	<div class="w-full max-w-sm rounded-md bg-bg-dark p-4">
		{#if title}
			<div class="flex items-center justify-between">
				<h1 class="font-bold">{title}</h1>
				<button type="button" class="btn icon" onclick={close}><X /></button>
			</div>
			<hr class="my-4" />
		{/if}
		{@render children()}
	</div>
</dialog>
