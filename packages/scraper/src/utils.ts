import { TPlatform } from "./types";

export async function wait(time: number) {
  return new Promise((res) => {
    setTimeout(() => {
      res(null);
    }, time);
  });
}

export function getPlayerKey(platform: TPlatform, player: string) {
  const date = new Date().toLocaleDateString("en-US");
  return `data:${date}:${platform}:player:${player}`;
}

export function getGameKey(id: string, platform: TPlatform) {
  return `match:${id}:${platform}`;
}
