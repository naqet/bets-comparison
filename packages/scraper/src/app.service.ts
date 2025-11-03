import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { SportsBlazeService } from "./sports-blaze/sports-blaze.service";
import { DB_CLIENT } from "./db/db.module";
import { type DbClient, gamesTable, sql } from "@comparison/database";

@Injectable()
export class AppService implements OnModuleInit {
  private readonly logger = new Logger(AppService.name);
  constructor(
    @Inject(DB_CLIENT) private readonly db: DbClient,
    private readonly sbService: SportsBlazeService,
  ) {}
  async onModuleInit() {
    this.logger.log("Checking if today's games are in DB...");
    let games = await this.db
      .select()
      .from(gamesTable)
      // Make sure you are checking proper date for US
      .where(sql`${gamesTable.timestamp}::date = CURRENT_DATE`);

    if (!games.length) {
      this.logger.log("❌ No today's games in DB");
      const todaysGames = await this.sbService.getTodaysGames();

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
}
