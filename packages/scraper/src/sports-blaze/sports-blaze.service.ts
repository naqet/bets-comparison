import { Injectable, Logger } from "@nestjs/common";

@Injectable()
export class SportsBlazeService {
  private readonly logger = new Logger(SportsBlazeService.name);
  private readonly apiKey: string;

  constructor() {
    const apiKey = process.env.SPORTS_BLAZE_KEY;

    if (!apiKey) {
      throw new Error("SPORTS_BLAZE_KEY not found in environment variables");
    }
    this.apiKey = apiKey;
  }

  async getTodaysGames() {
    this.logger.log("Fetching today's games with SportsBlaze API...");
    const now = new Date().toLocaleDateString("en-CA");
    const res = await fetch(
      `https://api.sportsblaze.com/nba/v1/schedule/daily/${now}.json?key=${this.apiKey}`,
    );

    type Response = {
      games: {
        teams: { away: { name: string }; home: { name: string } };
        date: string;
      }[];
    };

    const { games } = (await res.json()) as Response;
    this.logger.log("✅ Got games from external API");
    return games;
  }
}
