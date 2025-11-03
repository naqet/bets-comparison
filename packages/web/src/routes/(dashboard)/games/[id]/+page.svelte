<script lang="ts">
	let { data } = $props();
</script>

<section class="flex w-full flex-col gap-4 rounded-md p-4">
	{#each Object.entries(data.data) as [player, stats] (player)}
		<details>
			<summary class="text-lg font-bold capitalize">
				{player}
			</summary>
			<ul class="flex flex-col gap-2">
				{#each Object.entries(stats) as [betType, odds] (betType)}
					<li>
						<h4 class="capitalize">{betType}</h4>
						<div>
							<ul
								class="grid grid-cols-10 rounded-t-md border bg-bg-dark p-2 text-center font-bold"
							>
								<li>Threshold</li>
								<li>STS</li>
							</ul>
							<div class="grid rounded-b-md border-x border-b">
								{#each Object.entries(odds) as [threshold, value] (threshold)}
									<ol class="grid grid-cols-10 items-center p-1 px-2 odd:bg-bg">
										<li class="text-center">{threshold}</li>
										<li><button class="btn w-full">{value}</button></li>
									</ol>
								{/each}
							</div>
						</div>
					</li>
				{/each}
			</ul>
		</details>
	{/each}
</section>
