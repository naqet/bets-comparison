import {
  nbaTeamMap,
  gameLinksTable,
  type DbClient,
  bettingSitesTable,
  eq,
  BetType,
} from "@comparison/database";
import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { GlideClient, GlideString, TimeUnit } from "@valkey/valkey-glide";
import { BrowserProvider } from "src/browser/browser.provider";
import { DB_CLIENT } from "src/db/db.module";
import {
  CardData,
  CategoryData,
  GameEntry,
  GameWithLink,
  Odds,
  Platform,
} from "src/types";
import { getGameKey } from "src/utils";
import { VALKEY_CLIENT } from "src/valkey/valkey.module";

@Injectable()
export class StsService implements OnModuleInit {
  private readonly logger = new Logger(StsService.name);

  constructor(
    @Inject(DB_CLIENT) private readonly db: DbClient,
    @Inject(VALKEY_CLIENT) private readonly vk: GlideClient,
    private readonly browserProvider: BrowserProvider,
  ) {}

  async onModuleInit() {
    const stsData = (
      await this.db
        .select()
        .from(bettingSitesTable)
        .where(eq(bettingSitesTable.name, Platform.STS))
    ).at(0);
    if (!stsData) {
      throw new Error("STS data not in db");
    }

    const todaysGames = await this.db.query.gamesTable.findMany({
      with: {
        links: {
          with: {
            bettingSite: true,
          },
        },
      },
    });

    const missingGamesData: {
      id: string;
      homeTeam: string;
      awayTeam: string;
    }[] = [];

    let gamesWithLinks: GameWithLink[] = [];

    for (const game of todaysGames) {
      const gameLink = game.links.find(
        (link) => link.bettingSite.name === Platform.STS,
      );

      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
      const homeTeam = nbaTeamMap[game.homeTeam.toLowerCase()];
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
      const awayTeam = nbaTeamMap[game.awayTeam.toLowerCase()];

      if (!gameLink) {
        missingGamesData.push({
          id: game.id,
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          homeTeam,
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          awayTeam,
        });
      } else {
        gamesWithLinks.push({
          gameId: game.id,
          url: gameLink.url,
          siteId: gameLink.siteId,
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          homeTeam,
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          awayTeam,
        });
      }
    }

    if (missingGamesData.length) {
      this.logger.log("Fetching links for today's games");
      const gamesLinks = await this.getTodaysGamesLinks();
      this.logger.log("Processing games data");

      const values: (typeof gameLinksTable.$inferInsert)[] = [];

      for (const game of missingGamesData) {
        const gameLink = gamesLinks.find(
          (gameLink) =>
            gameLink.homeTeam === game.homeTeam &&
            gameLink.awayTeam === game.awayTeam,
        );

        if (!gameLink) continue;

        values.push({
          siteId: stsData.id,
          gameId: game.id,
          url: gameLink.link,
        });
      }

      this.logger.log("Inserting missing links for today's games");
      const newGameLinks = await this.db
        .insert(gameLinksTable)
        .values(values)
        .returning({
          siteId: gameLinksTable.siteId,
          gameId: gameLinksTable.gameId,
          url: gameLinksTable.url,
        });
      gamesWithLinks = newGameLinks.map((game) => {
        const gameData = missingGamesData.find(
          (missing) => missing.id === game.gameId,
        );
        return {
          ...game,
          homeTeam: gameData?.homeTeam ?? "Invalid team",
          awayTeam: gameData?.awayTeam ?? "Invalid team",
        };
      });

      this.logger.log("✅ Links for today's games are set");
    }

    const promises: Promise<void>[] = [];
    for (const game of gamesWithLinks) {
      const data = await this.vk.hgetall(getGameKey(game.gameId, Platform.STS));
      if (!data.length) {
        promises.push(this.processGame(game));
      }
    }

    // Check if we get
    if (promises.length) {
      await Promise.all(promises);
    }
  }

  private async getTodaysGamesLinks() {
    const browser = await this.browserProvider.getBrowser();
    const page = await browser.newPage();
    await page.setViewport({ width: 520, height: 5000 });
    await page.goto(
      "https://www.sts.pl/zaklady-bukmacherskie/koszykowka/usa/nba/2/14/131",
      { waitUntil: "networkidle2" },
    );

    await page.waitForSelector("bo-prematch-match-tiles-list", {
      timeout: 1000,
    });
    const games = await page.evaluate(() => {
      const list = document.querySelector("bo-prematch-match-tiles-list");

      if (!list) return [];

      const entries: GameEntry[] = [];
      for (const child of list.children) {
        if (child.tagName === "BO-ONE-TICKET-MATCH-GROUP-DATE") {
          const dateDiv = child.children.item(0);
          // Get data only from today and tomorrow
          if (
            dateDiv &&
            !dateDiv.textContent.includes("Dzisiaj") &&
            !dateDiv.textContent.includes("Jutro")
          ) {
            break;
          }
          continue;
        }

        const teams = child.querySelectorAll(
          ".one-ticket-match-tile-teams__team>span",
        );

        const firstTeam = teams.item(0);
        const secondTeam = teams.item(1);

        const link = child.querySelector("a");

        entries.push({
          homeTeam: firstTeam?.textContent ?? "Invalid Data",
          awayTeam: secondTeam?.textContent ?? "Invalid Data",
          link: link?.href ?? "Invalid URL",
        });
      }
      return entries;
    });

    await page.close();
    return games.map((game) => ({
      link: game.link,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
      homeTeam: nbaTeamMap[game.homeTeam.toLowerCase()],
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
      awayTeam: nbaTeamMap[game.awayTeam.toLowerCase()],
    }));
  }

  private async processGame(game: GameWithLink) {
    this.logger.log(`Getting bets for ${game.homeTeam} vs ${game.awayTeam}`);
    const data = await this.getGameData(game.url);
    this.logger.log(`Processing data for ${game.homeTeam} vs ${game.awayTeam}`);
    await this.processGameData(game.gameId, data);
    this.logger.log(
      `✅ Done processing data for ${game.homeTeam} vs ${game.awayTeam}`,
    );
  }

  private parseThreshold(threshold: string): string {
    const parts = threshold.split("+");

    // This means it should be under, because no + inside
    if (parts.length === 1) {
      return `under ${threshold}`;
    }

    return `over ${Number(parts[0]) - 0.5}`;
  }

  private async getGameData(url: string) {
    const browser = await this.browserProvider.getBrowser();
    const page = await browser.newPage();
    await page.setViewport({ width: 520, height: 1000 });
    await page.goto(url + "?bundle=betbuilder");

    await page.waitForSelector("cb-custom-bet-match-details");
    const data = await page.evaluate(() => {
      const cards = document.querySelectorAll(
        "cb-custom-bet-match-details-tile",
      );

      const data: CardData[] = [];

      for (const card of cards.values()) {
        const title =
          card
            .querySelector(".custom-bet-match-details-tile__header-title")
            ?.textContent.trim() ?? "Invalid title";
        const list = card.querySelector(
          "cb-custom-bet-match-details-tile-market",
        );
        if (!list) continue;

        const categoryData: CategoryData[] = [];
        for (let i = 0; i < list.children.length - 1; i += 2) {
          const betLabel = list.children.item(i);
          const bets = list.children.item(i + 1);

          if (!betLabel || !bets) continue;

          const odds: Odds[] = [];
          const buttons = bets.querySelectorAll(".odds-button__container");

          for (const btn of buttons.values()) {
            const threshold = btn
              .querySelector(".odds-button__label>span")
              ?.textContent.trim();
            const value = btn
              .querySelector(".odds-button__odd-value")
              ?.textContent.trim();

            if (!threshold || !value) {
              continue;
            }

            odds.push({ threshold, value });
          }

          categoryData.push({
            label: betLabel.textContent.trim(),
            odds,
          });
        }

        data.push({ title, data: categoryData });
      }

      return data;
    });
    await page.close();
    return data;
  }

  private async processGameData(gameId: string, data: CardData[]) {
    const playerCategories = data.filter((entry) =>
      entry.title.includes("Zawodnik - "),
    );

    type PlayersData = Record<string, Partial<Record<BetType, Odds[]>>>;

    const playersData: PlayersData = {};

    for (const category of playerCategories) {
      const betType = this.getBetType(category.title);
      for (const entry of category.data) {
        let player: string[] = [];
        if (betType === "threes") {
          player = entry.label.split(" ").slice(0, -8);
        } else {
          player = entry.label.split(" ").slice(0, -4);
        }
        if (player.length > 2) {
          player.unshift(player.pop()!);
        } else {
          player.reverse();
        }
        const playerName = player.join(" ").toLowerCase();

        if (!playersData[playerName]) {
          playersData[playerName] = {};
        }

        const hashData: Record<string, GlideString> = {};
        for (const odd of entry.odds) {
          const threshold = this.parseThreshold(odd.threshold);
          hashData[`${playerName}:${betType}:${threshold}`] = odd.value;
        }
        await this.vk.hsetex(getGameKey(gameId, Platform.STS), hashData, {
          //expiry: { type: TimeUnit.Seconds, count: 3000 },
        });
      }
    }
  }

  private getBetType(categoryTitle: string): BetType {
    switch (categoryTitle) {
      case "Zawodnik - punkty":
        return "points";
      case "Zawodnik - asysty":
        return "assists";
      case "Zawodnik - zbiórki":
        return "rebounds";
      case "Zawodnik - przechwyty":
        return "steals";
      case "Zawodnik - bloki":
        return "blocks";
      case "Zawodnik - trafione rzuty za 3 punkty":
        return "threes";
    }
    throw new Error("Invalid title");
  }
}
