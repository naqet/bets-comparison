import {
  bettingSitesTable,
  eq,
  Game,
  gameLinksTable,
  nbaTeamMap,
  type DbClient,
} from "@comparison/database";
import { Logger } from "@nestjs/common";
import { GlideClient } from "@valkey/valkey-glide";
import { JOBS, TypedQueue } from "src/infra/queue/queue.consts";
import { CardData, GameEntry, GameWithLink, TPlatform } from "src/types";
import { getGameKey } from "src/utils";

type TodaysGame = Game & {
  links: { url: string; siteId: string; bettingSite: { name: string } }[];
};

type MissingGame = Omit<Game, "createdAt" | "timestamp">;

export abstract class Bookmaker {
  protected abstract readonly logger: Logger;
  protected abstract readonly bookmaker: TPlatform;

  constructor(
    protected readonly db: DbClient,
    protected readonly vk: GlideClient,
    protected readonly queue: TypedQueue,
  ) {}

  async handleAllGames() {
    const bookmakerId = await this.getBookmakerId();

    const todaysGames = await this.db.query.gamesTable.findMany({
      with: {
        links: {
          with: {
            bettingSite: true,
          },
        },
      },
    });

    if (!todaysGames.length) {
      this.logger.log("No games today, so bookmaker is idle");
      return;
    }

    const data = this.getGamesWithLinks(todaysGames);
    const { missingLinksGames } = data;
    let { gameWithLinks } = data;

    if (missingLinksGames.length) {
      gameWithLinks = await this.getMissingGames(
        missingLinksGames,
        bookmakerId,
      );
    }

    for (const game of gameWithLinks) {
      const data = await this.vk.hgetall(getGameKey(game.id, this.bookmaker));

      if (!data.length) {
        await this.queue.add(JOBS.GET_GAME_DATA_JOB, {
          bookmaker: this.bookmaker,
          game,
        });
      }
    }
  }

  private async getBookmakerId() {
    const bookmakerData = (
      await this.db
        .select({ id: bettingSitesTable.id })
        .from(bettingSitesTable)
        .where(eq(bettingSitesTable.name, this.bookmaker))
    ).at(0);

    if (!bookmakerData) {
      throw new Error(`${this.bookmaker} data not available`);
    }

    return bookmakerData.id;
  }

  public async processGame(game: GameWithLink) {
    this.logger.log(`Getting bets for ${game.homeTeam} vs ${game.awayTeam}`);
    const data = await this.getGameOdds(game.url);
    this.logger.log(`Processing data for ${game.homeTeam} vs ${game.awayTeam}`);
    await this.processGameOdds(game.id, data);
    this.logger.log(
      `✅ Done processing data for ${game.homeTeam} vs ${game.awayTeam}`,
    );
  }

  private getGamesWithLinks(todaysGames: TodaysGame[]) {
    const missingLinksGames: MissingGame[] = [];
    const gamesWithLinks: GameWithLink[] = [];

    for (const game of todaysGames) {
      const bookmakersGameLink = game.links.find(
        (link) => link.bettingSite.name === this.bookmaker,
      );

      const homeTeam = nbaTeamMap[game.homeTeam.toLowerCase()];
      const awayTeam = nbaTeamMap[game.awayTeam.toLowerCase()];

      if (!bookmakersGameLink) {
        missingLinksGames.push({
          id: game.id,
          homeTeam,
          awayTeam,
        });
      } else {
        gamesWithLinks.push({
          id: game.id,
          url: bookmakersGameLink.url,
          siteId: bookmakersGameLink.siteId,
          homeTeam,
          awayTeam,
        });
      }
    }

    return { missingLinksGames, gameWithLinks: gamesWithLinks };
  }

  private async getMissingGames(
    missingGames: MissingGame[],
    bookmakerId: string,
  ) {
    this.logger.log("Fetching links for today's games");
    const gamesLinks: GameEntry[] = await this.getTodaysGamesLinks();
    this.logger.log("Processing games data");

    const values: (typeof gameLinksTable.$inferInsert)[] = [];

    for (const missingGame of missingGames) {
      const gameLink = gamesLinks.find(
        (gameLink) =>
          gameLink.homeTeam === missingGame.homeTeam &&
          gameLink.awayTeam === missingGame.awayTeam,
      );

      if (!gameLink) continue;

      values.push({
        siteId: bookmakerId,
        gameId: missingGame.id,
        url: gameLink.link,
      });
    }

    if (!values.length) {
      this.logger.warn(
        "Today's games not found on the website. Possible mismatch in team names",
      );
      return [];
    }

    this.logger.log("Inserting missing links for today's games");
    const newGameLinks = await this.db
      .insert(gameLinksTable)
      .values(values)
      .returning({
        siteId: gameLinksTable.siteId,
        id: gameLinksTable.gameId,
        url: gameLinksTable.url,
      });
    const gamesWithLinks = newGameLinks.map((game) => {
      const gameData = missingGames.find(
        (missingGame) => missingGame.id === game.id,
      );
      return {
        ...game,
        homeTeam: gameData?.homeTeam ?? "Invalid team",
        awayTeam: gameData?.awayTeam ?? "Invalid team",
      };
    });

    this.logger.log("✅ Links for today's games are set");
    return gamesWithLinks;
  }

  protected abstract getTodaysGamesLinks(): Promise<GameEntry[]>;
  protected abstract getGameOdds(url: string): Promise<CardData[]>;
  protected abstract processGameOdds(
    gameId: string,
    data: CardData[],
  ): Promise<void>;
}
