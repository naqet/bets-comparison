import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { JobData, JOBS, QUEUE, TypedJob } from "./queue.consts";
import { StsService } from "src/bookmaker/sts/sts.service";
import { LvbetService } from "src/bookmaker/lvbet/lvbet.service";
import { SportsBlazeService } from "src/domains/sports-blaze/sports-blaze.service";
import { Platform } from "src/types";

@Processor(QUEUE, { concurrency: 3 })
export class QueueProcessor extends WorkerHost {
  private readonly logger = new Logger(QueueProcessor.name);

  constructor(
    private readonly stsService: StsService,
    private readonly lvService: LvbetService,
    private readonly sbService: SportsBlazeService,
  ) {
    super();
  }

  async process(job: TypedJob) {
    this.logger.log(`Processing ${job.name}`);
    switch (job.name) {
      case JOBS.GET_TODAYS_GAMES_JOB:
        await this.handleGetTodaysGamesJob();
        break;
      case JOBS.GET_GAMES_LINKS_JOB:
        await this.handleGetGamesLinksJob(job.data);
        break;
      case JOBS.GET_GAME_DATA_JOB:
        await this.handleGetGameDataJob(job.data);
        break;
      default:
        this.logger.warn("Invalid job name");
        break;
    }
    this.logger.log(`Finished processing ${job.name}`);
  }

  async handleGetTodaysGamesJob() {
    await this.sbService.handleTodaysGames();
  }

  async handleGetGamesLinksJob(data: JobData) {
    switch (data.bookmaker) {
      case Platform.STS:
        await this.stsService.handleAllGames();
        break;
      case Platform.LV:
        await this.lvService.handleAllGames();
        break;
      default:
        throw new Error("Invalid bookmaker");
    }
  }

  async handleGetGameDataJob(data: JobData) {
    if (!data.game) {
      throw new Error("Missing data for get game data job");
    }
    switch (data.bookmaker) {
      case Platform.STS:
        await this.stsService.processGame(data.game);
        break;
      case Platform.LV:
        await this.lvService.processGame(data.game);
        break;
      default:
        throw new Error("Invalid bookmaker");
    }
  }
}
