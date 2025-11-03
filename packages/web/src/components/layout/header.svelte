<script lang="ts">
	import { page } from '$app/state';
	import { Coins, House, Icon } from 'lucide-svelte';
	import LogOutButton from '../base/log-out-button.svelte';
	import { resolve } from '$app/paths';
	import { type RouteId } from '$app/types';

	type NavItem = {
		name: string;
		href: RouteId;
		icon?: typeof Icon;
	};

	const items: NavItem[] = [
		{
			name: 'Overview',
			href: '/',
			icon: House
		},
		{
			name: 'Games',
			href: '/(dashboard)/games',
			icon: House
		}
	];
</script>

<nav>
	<ul class="flex h-full justify-around gap-4 p-4">
		<li class="max-sm:hidden">
			<a href={resolve('/')} class="btn ghost flex w-max items-center gap-2 font-bold">
				<Coins /> Your Coins
			</a>
		</li>
		{#each items as item, i (item.name)}
			<li>
				<a
					title={item.name}
					href={resolve(item.href)}
					aria-current={i === 0
						? page.url.pathname === item.href
						: page.url.pathname.includes(item.href)}
					class="btn ghost flex w-full items-center gap-2 aria-current:bg-bg max-sm:p-2 max-sm:text-xl"
				>
					<item.icon />
					<span class="max-sm:hidden">{item.name}</span>
				</a>
			</li>
		{/each}
		<li class="ml-auto">
			<LogOutButton />
		</li>
	</ul>
</nav>
