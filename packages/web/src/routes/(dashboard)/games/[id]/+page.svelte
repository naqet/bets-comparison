<script lang="ts">
	let { data } = $props();

	let query = $state('');

	type testing = [string, unknown];
	function sortOdds(a: testing, b: testing) {
		const [type, value] = a[0].split(' ');
		const [typeTwo, valueTwo] = b[0].split(' ');

		if (type === 'over' && typeTwo === 'under') {
			return 1;
		}

		if (type === 'under' && typeTwo === 'over') {
			return 0;
		}

		return Number(value) - Number(valueTwo);
	}

	let playersData = $derived(() => {
		const result = Object.entries(data.data);

		if (!query) {
			return result;
		}

		return Object.entries(data.data).filter(([player]) =>
			player.toLowerCase().includes(query.toLowerCase())
		);
	});
</script>

<section class="flex w-full flex-col gap-4 rounded-md p-4">
	<input type="search" placeholder="Search player..." bind:value={query} />
	{#each playersData() as [player, stats] (player)}
		<details open>
			<summary class="text-lg font-bold capitalize">
				{player}
			</summary>
			<ul class="flex flex-col gap-2">
				{#each Object.entries(stats) as [betType, odds] (betType)}
					<li>
						<h4 class="capitalize">{betType}</h4>
						<div class="overflow-hidden rounded-md border">
							<ul class="grid grid-cols-10 border-b bg-bg-dark p-2 text-center font-bold">
								<li>Threshold</li>
								<li>STS</li>
								<li>LVBet</li>
							</ul>
							<div class="grid rounded-b-md">
								{#each Object.entries(odds).sort(sortOdds) as [threshold, bookmakersData] (threshold)}
									<ol class="grid grid-cols-10 items-center p-1 px-2 odd:bg-bg">
										<li class="text-center">{threshold}</li>
										{#each bookmakersData as odd (odd.bookmaker + odd.value)}
											<li class="grid place-items-center">
												<button
													class="min-w-16 rounded-md border-2 border-bg-dark bg-bg-light px-1.5 py-0.5 hover:bg-bg data-[best='true']:border-amber-400 data-[best='true']:bg-amber-100"
												>
													{odd.value}
												</button>
											</li>
										{/each}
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
