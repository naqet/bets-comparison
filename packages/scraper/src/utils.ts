import { GameEntry, TPlatform } from './types';

export async function wait(time: number) {
  return new Promise((res) => {
    setTimeout(() => {
      res(null);
    }, time);
  });
}

export function getPlayerKey(platform: TPlatform, player: string) {
  const date = new Date().toLocaleDateString('en-US');
  return `data:${date}:${platform}:player:${player}`;
}

export function getGameKey(platform: TPlatform, game: GameEntry) {
  const date = new Date().toLocaleDateString('en-US');
  const teams = [game.teamOne.toLowerCase(), game.teamTwo.toLowerCase()]
    .sort()
    .join('-')
    .toLowerCase();
  return `data:${date}:${platform}:game:${teams}`;
}
