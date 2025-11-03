<script lang="ts">
	import { resolve } from '$app/paths';

	let { data, children } = $props();
</script>

<main class="flex px-4 gap-4">
	<aside class="flex w-full max-w-xs flex-col gap-2 rounded-md bg-bg p-4">
		<h2>Games</h2>
		<ul class="flex flex-col gap-2">
			{#each data.games as game (game.id)}
				<li>
					<a
						href={resolve('/(dashboard)/games/[id]', { id: game.id })}
						class="block w-full rounded-md border border-bg-dark p-2 text-center text-sm"
					>
						<article>
							<h3>
								{game.homeTeam} @ {game.awayTeam}
							</h3>
							{game.timestamp.toLocaleDateString('pl-PL')}
						</article>
					</a>
				</li>
			{/each}
		</ul>
	</aside>
    {@render children?.()}
</main>
