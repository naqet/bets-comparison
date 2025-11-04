import { relations } from "drizzle-orm";
import {
  //doublePrecision,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const bettingSitesTable = pgTable("betting_sites", {
  id: uuid().primaryKey().defaultRandom(),
  name: varchar().notNull(),
  baseUrl: varchar().notNull(),
  createdAt: timestamp().defaultNow().notNull(),
});
export type BettingSite = typeof bettingSitesTable.$inferSelect;

export const gamesTable = pgTable("games", {
  id: uuid().primaryKey().defaultRandom(),
  homeTeam: varchar().notNull(),
  awayTeam: varchar().notNull(),
  timestamp: timestamp().notNull(),
  createdAt: timestamp().defaultNow().notNull(),
});
export const gamesRelations = relations(gamesTable, ({ many }) => ({
  links: many(gameLinksTable),
}));
export type Game = typeof gamesTable.$inferSelect;

export const gameLinksTable = pgTable("game_links_table", {
  id: uuid().primaryKey().defaultRandom(),
  gameId: uuid()
    .references(() => gamesTable.id, { onDelete: "cascade" })
    .notNull(),
  url: varchar().notNull(),
  siteId: uuid()
    .references(() => bettingSitesTable.id, { onDelete: "cascade" })
    .notNull(),
  createdAt: timestamp().defaultNow().notNull(),
});
export const gameLinksRelations = relations(gameLinksTable, ({ one }) => ({
  game: one(gamesTable, {
    fields: [gameLinksTable.gameId],
    references: [gamesTable.id],
  }),
  bettingSite: one(bettingSitesTable, {
    fields: [gameLinksTable.siteId],
    references: [bettingSitesTable.id],
  }),
}));
export type GameLink = typeof gameLinksTable.$inferSelect;

// export const playersTable = pgTable('players', {
// 	id: uuid().primaryKey().defaultRandom(),
// 	gameId: uuid()
// 		.references(() => gamesTable.id, { onDelete: 'cascade' })
// 		.notNull(),
// 	name: varchar().notNull(),
// 	createdAt: timestamp().defaultNow().notNull()
// });
// export type Player = typeof playersTable.$inferSelect;
//
export const betTypeEnum = pgEnum("bet_type", [
  "points",
  "rebounds",
  "assists",
  "blocks",
  "threes",
  "steals",
]);
export type BetType = (typeof betTypeEnum.enumValues)[number];
//
// export const playerBetsTable = pgTable('player_bets', {
// 	id: uuid().primaryKey().defaultRandom(),
// 	gameId: uuid()
// 		.references(() => gamesTable.id, { onDelete: 'cascade' })
// 		.notNull(),
// 	playerId: uuid()
// 		.references(() => playersTable.id, { onDelete: 'cascade' })
// 		.notNull(),
// 	type: betTypeEnum().notNull(),
// 	// TO-DO think about changing it to over/under
// 	threshold: varchar().notNull(),
// 	value: doublePrecision().notNull(),
// 	createdAt: timestamp().defaultNow().notNull()
// });
// export type PlayerBet = typeof playerBetsTable.$inferSelect;
