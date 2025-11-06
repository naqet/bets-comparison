import { nbaTeamMap, type DbClient, BetType } from "@comparison/database";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { GlideClient, GlideString } from "@valkey/valkey-glide";
import { BrowserProvider } from "src/infra/browser/browser.provider";
import { DB_CLIENT } from "src/infra/db/db.module";
import { CardData, CategoryData, GameEntry, Odds, Platform } from "src/types";
import { getGameKey } from "src/utils";
import { VALKEY_CLIENT } from "src/infra/valkey/valkey.module";
import { Bookmaker } from "../bookmaker.interface";
import { InjectQueue } from "@nestjs/bullmq";
import { JOBS, QUEUE, type TypedQueue } from "src/infra/queue/queue.consts";

@Injectable()
export class StsService extends Bookmaker {
  protected readonly bookmaker = Platform.STS;
  protected readonly logger = new Logger(StsService.name);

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
      "https://www.sts.pl/zaklady-bukmacherskie/koszykowka/usa/nba/2/14/131",
      { waitUntil: "networkidle2" },
    );

    await page.waitForSelector(".prematch-match-tiles-list", {
      timeout: 2000,
    });

    const games = await page.evaluate(() => {
      const list = document.querySelector(".prematch-match-tiles-list");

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
      homeTeam: nbaTeamMap[game.homeTeam.toLowerCase()],
      awayTeam: nbaTeamMap[game.awayTeam.toLowerCase()],
    }));
  }

  protected async getGameOdds(url: string) {
    const browser = await this.browserProvider.getBrowser();
    const page = await browser.newPage();
    await page.setViewport({ width: 520, height: 1000 });
    await page.goto(url + "?bundle=betbuilder");

    await page.waitForSelector("cb-custom-bet-match-details");
    const data: CardData[] = await page.evaluate(() => {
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

  protected async processGameOdds(gameId: string, data: CardData[]) {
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

  private parseThreshold(threshold: string): string {
    const parts = threshold.split("+");

    // This means it should be under, because no + inside
    if (parts.length === 1) {
      return `under ${threshold}`;
    }

    return `over ${Number(parts[0]) - 0.5}`;
  }
}
