export type GameEntry = {
  homeTeam: string;
  awayTeam: string;
  link: string;
};

export type BetType =
  | "assists"
  | "points"
  | "rebounds"
  | "steals"
  | "threes"
  | "blocks";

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
} as const;

export type TPlatform = keyof typeof Platform;
