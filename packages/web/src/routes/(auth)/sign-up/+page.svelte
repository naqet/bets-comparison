<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { authClient } from '$lib/client/authClient';

	let email: string = '';
	let name: string = '';
	let password: string = '';
	let confirmPassword: string = '';
	let loading: boolean = false;
	let error: string | null = null;

	async function handleSignUp(e: SubmitEvent) {
		e.preventDefault();
		try {
			loading = true;

			if (password !== confirmPassword) {
				throw new Error('Passwords are not the same!');
			}

			const res = await authClient.signUp.email({
				name,
				email,
				password
			});

			if (res.error) {
				throw new Error(res.error.message);
			}

			await goto(resolve('/login'));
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

<form on:submit={handleSignUp} class="flex w-full max-w-xs flex-col gap-2 bg-bg p-4 shadow-m">
	<label class="grid gap-1">
		Name
		<input type="text" name="name" bind:value={name} required />
	</label>

	<label class="grid gap-1">
		Email
		<input type="email" name="email" bind:value={email} required />
	</label>

	<label class="grid gap-1">
		Password
		<input type="password" name="password" bind:value={password} required />
	</label>

	<label class="grid gap-1">
		Confirm password
		<input type="password" name="confirm-password" bind:value={confirmPassword} required />
	</label>

	<button class="btn primary" disabled={loading}>Sign up</button>
	{#if !!error}
		<small class="text-light-re">{error}</small>
	{/if}
	<a href={resolve('/login')} class="text-sm">Log in</a>
</form>
