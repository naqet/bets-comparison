import { getValkeyClient } from '$lib/server/valkey';
import type { BetType } from '@comparison/database';
import type { PageServerLoad } from './$types';

// type DisplayList = Record<
// 	string,
// 	Partial<Record<BetType, Array<{ threshold: string; value: string }>>>
// >;

type DisplayList = Record<
	string,
	Partial<Record<BetType, Record<string, Array<{ bookmaker: string; value: string }>>>>
>;

export const load: PageServerLoad = async ({ params }) => {
	const gameId = params.id;
	const vk = await getValkeyClient();

	const stsData = await vk.hgetall(`match:${gameId}:STS`);
	const result: DisplayList = {};

	for (const entry of stsData) {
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

		if (!result[player][betType][threshold]) {
			result[player][betType][threshold] = [];
		}

		result[player][betType][threshold].push({ bookmaker: 'STS', value: String(entry.value) });
	}

	const lvData = await vk.hgetall(`match:${gameId}:LVBET`);

	for (const entry of lvData) {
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

		if (!result[player][betType][threshold]) {
			result[player][betType][threshold] = [];
		}

		result[player][betType][threshold].push({ bookmaker: 'LVBET', value: String(entry.value) });
	}

	return { data: result };
};
