import { Job, Queue } from "bullmq";
import { GameWithLink, TPlatform } from "src/types";

export const QUEUE = "queue";

export const JOBS = {
  GET_TODAYS_GAMES_JOB: "get-todays-games",
  GET_GAMES_LINKS_JOB: "get-games-links",
  GET_GAME_DATA_JOB: "get-game-data",
} as const;

type Jobs = (typeof JOBS)[keyof typeof JOBS];

export type JobData = { bookmaker: TPlatform; game?: GameWithLink };
export type TypedQueue = Queue<JobData, void, Jobs>;
export type TypedJob = Job<JobData, void, Jobs>;
