<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { authClient } from '$lib/client/authClient';

	let email: string = '';
	let password: string = '';
	let loading: boolean = false;
	let error: string | null = null;

	async function handleLogin(e: SubmitEvent) {
		e.preventDefault();
		try {
			loading = true;

			const res = await authClient.signIn.email({
				email,
				password
			});

			if (res.error) {
				throw new Error(res.error.message);
			}

			await goto(resolve('/'));
		} catch (e) {
			if (e instanceof Error) {
				error = e.message;
			} else {
				error = 'Something went wrong';
			}
		} finally {
			loading = false;
		}
	}
</script>

<form onsubmit={handleLogin} class="flex w-full max-w-xs flex-col gap-2 bg-bg p-4 shadow-m">
	<label class="grid gap-1">
		Email
		<input type="email" name="email" required bind:value={email} />
	</label>

	<label class="grid gap-1">
		Password
		<input type="password" name="email" required bind:value={password} />
	</label>

	<button class="btn" disabled={loading}>Log in</button>
	{#if !!error}
		<small class="text-light-re">{error}</small>
	{/if}
	<a href={resolve('/sign-up')} class="text-sm">Sign up</a>
</form>
