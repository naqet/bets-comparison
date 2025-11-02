import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { type Cache } from "cache-manager";
import { launch } from "puppeteer";
import {
  BetType,
  CardData,
  CategoryData,
  GameEntry,
  Odds,
  Platform,
} from "src/types";
import { getGameKey, getPlayerKey } from "src/utils";

@Injectable()
export class StsService implements OnModuleInit {
  private readonly logger = new Logger(StsService.name);

  constructor(@Inject(CACHE_MANAGER) private readonly db: Cache) {}

  async onModuleInit() {
    const storeIterator = this.db.stores.at(0)?.iterator;

    let games: GameEntry[] = [];
    let hasPlayers = false;
    if (storeIterator) {
      for await (const [rawKey, rawValue] of storeIterator("namespace")) {
        const key = rawKey as string;
        const value = rawValue as string;

        const date = new Date().toLocaleDateString("en-US");
        const prefix = `${date}:${Platform.STS}:game`;
        if (key.includes(`${date}:${Platform.STS}:player`)) {
          hasPlayers = true;
        }

        if (key.includes(prefix)) {
          const rawTeams = key.split(":").at(-1)!;
          const teams = rawTeams.split("-");
          const teamOne = teams.at(0);
          const teamTwo = teams.at(1);

          if (!teamOne || !teamTwo) {
            this.logger.warn(`Couldn't parse properly teams for key: ${key}`);
            continue;
          }
          games.push({
            teamOne,
            teamTwo,
            link: value,
          });
        }
      }
    }

    if (!games.length) {
      this.logger.log("Fetching todays games");
      games = await this.getTodayGames();
      this.logger.log("Processing games data");
      await this.processGames(games);
    }
    if (!hasPlayers) {
      const promises: Promise<void>[] = [];

      for (const game of games) {
        promises.push(this.processGame(game));
      }

      await Promise.all(promises);
    }
  }

  private async getTodayGames() {
    const browser = await launch();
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
          teamOne: firstTeam?.textContent ?? "Invalid Data",
          teamTwo: secondTeam?.textContent ?? "Invalid Data",
          link: link?.href ?? "Invalid URL",
        });
      }
      return entries;
    });

    await browser.close();
    return games;
  }

  private async processGame(game: GameEntry) {
    this.logger.log(`Getting bets for ${game.teamOne} vs ${game.teamTwo}`);
    const data = await this.getGameData(game.link);
    this.logger.log(
      `Processing data for game ${game.teamOne} vs ${game.teamTwo}`,
    );
    await this.processGameData(data);
    this.logger.log(
      `✅ Done processing data for game ${game.teamOne} vs ${game.teamTwo}`,
    );
  }

  private async processGames(games: GameEntry[]) {
    for (const game of games) {
      await this.db.set(getGameKey(Platform.STS, game), game.link);
    }
  }

  private async getGameData(url: string) {
    const browser = await launch();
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

    await browser.close();
    return data;
  }

  private async processGameData(data: CardData[]) {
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
        playersData[playerName][betType] = entry.odds;
      }
    }

    for (const [player, data] of Object.entries(playersData)) {
      await this.db.set(getPlayerKey(Platform.STS, player), data);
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
