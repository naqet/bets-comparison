<script lang="ts">
	import { goto } from '$app/navigation';
	import { authClient } from '$lib/client/authClient';
	import { LogOut } from 'lucide-svelte';
	import { resolve } from '$app/paths';

	let loading = $state(false);

	function handleLogOut() {
		loading = true;
		authClient.signOut({
			fetchOptions: {
				onSuccess: async () => {
					await goto(resolve('/login'));
				},
				onError: () => {
					// TO-DO toast with message
					loading = false;
				}
			}
		});
	}
</script>

<button
	type="button"
	class="btn flex w-max items-center justify-center gap-2"
	disabled={loading}
	onclick={handleLogOut}
>
	<LogOut />
	Log out
</button>
