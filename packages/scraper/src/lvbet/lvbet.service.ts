import {
  bettingSitesTable,
  BetType,
  eq,
  gameLinksTable,
  nbaTeamMap,
  type DbClient,
} from "@comparison/database";
import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { GlideClient, GlideString, TimeUnit } from "@valkey/valkey-glide";
import { BrowserProvider } from "src/browser/browser.provider";
import { DB_CLIENT } from "src/db/db.module";
import { GameEntry, GameWithLink, Odds, Platform } from "src/types";
import { getGameKey, wait } from "src/utils";
import { VALKEY_CLIENT } from "src/valkey/valkey.module";

type CategoryData = {
  playerName: string;
  odds: Record<string, string>;
};

type CardData = {
  title: string;
  data: CategoryData[];
};

@Injectable()
export class LvbetService implements OnModuleInit {
  private readonly logger = new Logger(LvbetService.name);

  constructor(
    @Inject(DB_CLIENT) private readonly db: DbClient,
    @Inject(VALKEY_CLIENT) private readonly vk: GlideClient,
    private readonly browserProvider: BrowserProvider,
  ) {}
  async onModuleInit() {
    const lvData = (
      await this.db
        .select()
        .from(bettingSitesTable)
        .where(eq(bettingSitesTable.name, Platform.LV))
    ).at(0);

    if (!lvData) {
      throw new Error("LVBET data not in db");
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
        (link) => link.bettingSite.name === Platform.LV,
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
          siteId: lvData.id,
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
      const data = await this.vk.hgetall(getGameKey(game.gameId, Platform.LV));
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
      "https://lvbet.pl/pl/zaklady-bukmacherskie/koszykowka/usa/nba-ogladaj-na-zywo!/--/3/60762/61118/",
      { waitUntil: "networkidle2" },
    );

    await page.waitForSelector("bcf-match-item-selector", {
      timeout: 5000,
    });

    // We need to wait for all games to display
    await wait(500);

    const games = await page.evaluate(() => {
      const cards = document.querySelectorAll("bcf-match-item-selector");

      if (!cards.length) return [];

      const entries: GameEntry[] = [];
      for (const card of cards) {
        const dateEl = card.querySelector("bcfds-typography");
        if (
          !dateEl ||
          (dateEl &&
            !dateEl.textContent.includes("Dzisiaj") &&
            !dateEl.textContent.includes("Jutro"))
        ) {
          continue;
        }

        const linkEl = card.querySelector("a");
        const teamsElements = card.querySelectorAll(
          ".ds-single-game__teams bcfds-typography",
        );

        const homeTeam =
          teamsElements.item(0)?.textContent.trim() ?? "Invalid Team";
        const awayTeam =
          teamsElements.item(1)?.textContent.trim() ?? "Invalid Team";

        entries.push({
          homeTeam,
          awayTeam,
          link: linkEl?.href ?? "Invalid URL",
        });
      }
      return entries;
    });

    await page.close();
    return games.map((game) => {
      const eventId = game.link.split("/").at(-2);
      let link = "Invalid URL";
      if (eventId) {
        // LVBet has iframe widget with player stats
        link = `https://bv2-us.digitalsportstech.com/widgets?sb=beefeepl-lv&language=pl&event=${eventId}`;
      }
      return {
        link,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
        homeTeam: nbaTeamMap[game.homeTeam.toLowerCase()],
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
        awayTeam: nbaTeamMap[game.awayTeam.toLowerCase()],
      };
    });
  }

  private async processGame(game: GameWithLink) {
    this.logger.log(`Getting bets for ${game.homeTeam} vs ${game.awayTeam}`);
    const data = await this.getGamePlayersStats(game.url);
    this.logger.log(`Processing data for ${game.homeTeam} vs ${game.awayTeam}`);
    await this.processGameData(game.gameId, data);
    this.logger.log(
      `✅ Done processing data for ${game.homeTeam} vs ${game.awayTeam}`,
    );
  }

  private async getGamePlayersStats(url: string) {
    const browser = await this.browserProvider.getBrowser();
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 1000 });
    await page.goto(url);
    // Wait for categories to load
    await page.waitForSelector("app-ss-markets");
    const categories = await page.$$("app-ss-markets");
    const data: CardData[] = [];
    for (const cat of categories) {
      await cat.click();
      await cat.waitForSelector(".player");
      const catTitle = await cat.$eval(
        ".market-group-title > div",
        (el) => el.textContent,
      );
      const categoryData: CategoryData[] = [];
      const playerContainers = await cat.$$(".player");
      for (const playerContainer of playerContainers) {
        const name = await playerContainer.evaluate((el) => {
          const nameContainer = el.firstElementChild;
          if (!nameContainer) return "";
          return nameContainer.firstChild?.textContent?.trim() ?? "";
        });
        // Odds for currently selected option aren't displayed in option tag
        const currentOdd = await playerContainer.$eval(
          "app-odds-button button",
          (el) => el.textContent,
        );
        let currentThreshold = "";
        const rawOdds = await playerContainer.$$eval("option", (options) =>
          options.map((el) => el.textContent),
        );
        const odds = rawOdds.reduce<Record<string, string>>((acc, raw) => {
          const parts = raw.split(/\s+/).filter(Boolean);
          if (parts.length < 2) {
            currentThreshold = parts.at(0) ?? "";
            return acc;
          }
          const threshold = parts.at(0);
          let oddsWithParenthesis = parts.at(-1);

          if (!threshold || typeof oddsWithParenthesis === "undefined") {
            this.logger.warn(
              `${catTitle} threshold or odds for ${name} are corrupt: ${parts.toString()}`,
            );
            return acc;
          }

          oddsWithParenthesis = oddsWithParenthesis.slice(1, -1);

          acc[this.parseThreshold(threshold)] = oddsWithParenthesis;
          return acc;
        }, {});
        odds[this.parseThreshold(currentThreshold)] = currentOdd.trim();
        categoryData.push({ playerName: name, odds });
      }
      data.push({ title: catTitle, data: categoryData });
    }

    await page.close();
    return data;
  }

  private parseThreshold(threshold: string): string {
    const parts = threshold.split("+");

    // This means it should be under, because no + inside
    if (parts.length === 1) {
      return `under ${threshold}`;
    }

    return `over ${Number(parts[0]) - 0.5}`;
  }

  private async processGameData(gameId: string, data: CardData[]) {
    type PlayersData = Record<string, Partial<Record<BetType, Odds[]>>>;

    const playersData: PlayersData = {};

    for (const category of data.filter((en) => !en.title.includes("+"))) {
      const betType = this.getBetType(category.title);
      for (const entry of category.data) {
        const player = entry.playerName.toLowerCase();
        if (!player) {
          playersData[player] = {};
        }

        const hashData: Record<string, GlideString> = {};
        for (const [threshold, value] of Object.entries(entry.odds)) {
          hashData[`${player}:${betType}:${threshold}`] = value;
        }
        await this.vk.hsetex(getGameKey(gameId, Platform.LV), hashData, {
          //expiry: { type: TimeUnit.Seconds, count: 3000 },
        });
      }
    }
  }

  private getBetType(categoryTitle: string): BetType {
    switch (categoryTitle.toLowerCase()) {
      case "punkty (przynajmniej)":
        return "points";
      case "asysty (przynajmniej)":
        return "assists";
      case "suma zbiórek (przynajmniej)":
        return "rebounds";
      case "przechwyty (przynajmniej)":
        return "steals";
      case "strzały zablokowane (przynajmniej)":
        return "blocks";
      case "rzuty z gry za 3 pkt trafione (przynajmniej)":
        return "threes";
    }
    console.log(categoryTitle);
    throw new Error("Invalid title");
  }
}
