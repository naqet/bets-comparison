import { BetType, nbaTeamMap, type DbClient } from "@comparison/database";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { GlideClient, GlideString, TimeUnit } from "@valkey/valkey-glide";
import { BrowserProvider } from "src/infra/browser/browser.provider";
import { DB_CLIENT } from "src/infra/db/db.module";
import { CardData, CategoryData, GameEntry, Odds, Platform } from "src/types";
import { getGameKey, wait } from "src/utils";
import { VALKEY_CLIENT } from "src/infra/valkey/valkey.module";
import { Bookmaker } from "../bookmaker.interface";
import { JOBS, QUEUE, type TypedQueue } from "src/infra/queue/queue.consts";
import { InjectQueue } from "@nestjs/bullmq";

@Injectable()
export class LvbetService extends Bookmaker {
  protected readonly bookmaker = Platform.LV;
  protected readonly logger = new Logger(LvbetService.name);

  constructor(
    @Inject(DB_CLIENT) protected readonly db: DbClient,
    @Inject(VALKEY_CLIENT) protected readonly vk: GlideClient,
    @InjectQueue(QUEUE) protected readonly queue: TypedQueue,
    private readonly browserProvider: BrowserProvider,
  ) {
    super(db, vk, queue);
    //this.queue.add(JOBS.GET_GAMES_LINKS_JOB, { bookmaker: this.bookmaker });
  }
  protected async getTodaysGamesLinks() {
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

  protected async getGameOdds(url: string) {
    const browser = await this.browserProvider.getBrowser();
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 1000 });
    await page.goto(url);
    // Wait for categories to load
    try {
      await page.waitForSelector("app-ss-markets", { timeout: 5000 });
    } catch {
      this.logger.warn(`Bets for this game are not available: ${url}`);
      return [];
    }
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
          const oddsWithParenthesis = parts.at(-1);

          if (!threshold || typeof oddsWithParenthesis === "undefined") {
            this.logger.warn(
              `${catTitle} threshold or odds for ${name} are corrupt: ${parts.toString()}`,
            );
            return acc;
          }

          const oddsWithoutParenthesis = oddsWithParenthesis.slice(1, -1);

          acc[threshold] = oddsWithoutParenthesis;
          return acc;
        }, {});
        odds[currentThreshold] = currentOdd.trim();
        const oddsArr = Object.entries(odds).map(([threshold, value]) => ({
          threshold,
          value,
        }));
        categoryData.push({ label: name, odds: oddsArr });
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

  protected async processGameOdds(gameId: string, data: CardData[]) {
    type PlayersData = Record<string, Partial<Record<BetType, Odds[]>>>;

    const playersData: PlayersData = {};

    for (const category of data.filter((en) => !en.title.includes("+"))) {
      const betType = this.getBetType(category.title);
      for (const entry of category.data) {
        const player = entry.label.toLowerCase();
        if (!player) {
          playersData[player] = {};
        }

        const hashData: Record<string, GlideString> = {};
        for (const odd of entry.odds) {
          const threshold = this.parseThreshold(odd.threshold);
          hashData[`${player}:${betType}:${threshold}`] = odd.value;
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
    throw new Error("Invalid title");
  }
}
