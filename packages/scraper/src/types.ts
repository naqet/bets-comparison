import { BetType } from "@comparison/database";

export type GameEntry = {
  homeTeam: string;
  awayTeam: string;
  link: string;
};

export type Bet = {
  player: string;
  threshold: string;
  type: BetType;
};

export type Odds = {
  threshold: string;
  value: string;
};

export type CategoryData = {
  label: string;
  odds: Odds[];
};

export type CardData = {
  title: string;
  data: CategoryData[];
};

export const Platform = {
  STS: "STS",
  LV: "LVBET",
} as const;

export type TPlatform = (typeof Platform)[keyof typeof Platform];

export type GameWithLink = {
  gameId: string;
  url: string;
  siteId: string;
  homeTeam: string;
  awayTeam: string;
};
