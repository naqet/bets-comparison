import { Body, Controller, Inject, Post } from "@nestjs/common";
import { AppService } from "./app.service";
import { Bet, BetType } from "./types";

@Controller()
export class AppController {
  constructor(@Inject() private readonly appService: AppService) {}

  @Post()
  handleData(@Body() { bets }: { bets: string[] }) {
    const processedBets = bets.map((betString) => this.parseBet(betString));
    return this.appService.processBets(processedBets);
  }

  parseBet(bet: string): Bet {
    const name: string[] = [];
    let threshold = "";
    let betType: BetType = "points";

    for (const el of bet.split(" ")) {
      if (threshold) {
        if (el.startsWith("punkt")) {
          betType = "points";
        } else if (el.startsWith("asys")) {
          betType = "assists";
        } else if (el.startsWith("zbiór")) {
          betType = "rebounds";
        } else if (el.startsWith("przechw")) {
          betType = "steals";
        } else if (el.startsWith("blok")) {
          betType = "blocks";
        } else {
          betType = "threes";
        }
        break;
      }

      if (!threshold && !el.includes("+")) {
        name.push(el);
      } else {
        threshold = el;
      }
    }

    return {
      player: name.join(" ").toLowerCase(),
      threshold,
      type: betType,
    };
  }
}
