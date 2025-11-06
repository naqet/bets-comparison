import { gamesTable, sql, type DbClient } from "@comparison/database";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { type ConfigType } from "@nestjs/config";
import sportsBlazeConfig from "src/config/sports-blaze.config";
import { DB_CLIENT } from "src/infra/db/db.module";

@Injectable()
export class SportsBlazeService {
  private readonly logger = new Logger(SportsBlazeService.name);

  constructor(
    @Inject(sportsBlazeConfig.KEY)
    private readonly config: ConfigType<typeof sportsBlazeConfig>,
    @Inject(DB_CLIENT) private readonly db: DbClient,
  ) {}

  async handleTodaysGames() {
    this.logger.log("Checking if today's games are in DB...");
    let games = await this.db
      .select()
      .from(gamesTable)
      // Make sure you are checking proper date for US
      .where(sql`${gamesTable.timestamp}::date = CURRENT_DATE`);

    if (!games.length) {
      this.logger.log("❌ No today's games in DB");
      const todaysGames = await this.getTodaysGames();

      games = await this.db
        .insert(gamesTable)
        .values(
          todaysGames.map((game) => ({
            // Handle timezones
            timestamp: new Date(game.date),
            homeTeam: game.teams.home.name,
            awayTeam: game.teams.away.name,
          })),
        )
        .returning();
      this.logger.log("✅ Inserted today's games in the DB");
    }

    this.logger.log("✅ Today's games are up to date");
  }

  private async getTodaysGames() {
    this.logger.log("Fetching today's games with SportsBlaze API...");
    const now = new Date().toLocaleDateString("en-CA");
    const res = await fetch(
      `https://api.sportsblaze.com/nba/v1/schedule/daily/${now}.json?key=${this.config.apiKey}`,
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
