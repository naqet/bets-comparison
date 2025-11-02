import { Inject, Injectable } from "@nestjs/common";
import { Bet, TPlatform } from "./types";
import { Platform } from "./types";
import { getPlayerKey } from "./utils";
import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { type Cache } from "cache-manager";

@Injectable()
export class AppService {
  constructor(@Inject(CACHE_MANAGER) private readonly db: Cache) {}
  async processBets(bets: Bet[]) {
    const data: (Bet & { odds: Record<TPlatform, string> })[] = [];
    for (const bet of bets) {
      const buks: TPlatform[] = [Platform.STS];
      const playerOdds: Record<TPlatform, string> = { STS: "-" };
      for (const buk of buks) {
        const key = getPlayerKey(buk, bet.player);
        const odds = await this.db.get<string>(key);
        if (odds) {
          playerOdds[buk] = odds;
        }
      }
      data.push({ ...bet, odds: playerOdds });
    }

    return data;
  }
}
