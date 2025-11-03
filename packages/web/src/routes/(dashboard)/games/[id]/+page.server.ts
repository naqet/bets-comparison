import { getValkeyClient } from '$lib/server/valkey';
import type { BetType } from '@comparison/database';
import type { PageServerLoad } from './$types';

type DisplayList = Record<string, Partial<Record<BetType, Record<string, string>>>>;

export const load: PageServerLoad = async ({ params }) => {
	const gameId = params.id;
	const vk = await getValkeyClient();

	const data = await vk.hgetall(`match:${gameId}:STS`);

	const result: DisplayList = {};

	for (const entry of data) {
		const parts = String(entry.field).split(':');
		const threshold = parts.pop()!;
		const betType = parts.pop() as BetType;
		const player = parts.join(':');

		if (!result[player]) {
			result[player] = {};
		}

		if (!result[player][betType]) {
			result[player][betType] = {};
		}

		result[player][betType][threshold.slice(0, -1)] = String(entry.value);
	}

	return { data: result };
};
