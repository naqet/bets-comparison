import { drizzle } from "drizzle-orm/node-postgres";
import { bettingSitesTable, gamesTable, gameLinksTable } from "./schema/schema";
import * as dotenv from "dotenv";
import { Pool } from "pg";

dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL not found in environment variables");
}

async function seed() {
  const client = new Pool({
    connectionString: process.env.DATABASE_URL,
  });
  const db = drizzle(client);

  console.log("🌱 Starting database seed...");

  try {
    // Insert betting sites
    console.log("📊 Seeding betting sites...");
    const sites = await db
      .insert(bettingSitesTable)
      .values([
        {
          name: "STS",
          baseUrl: "https://www.sts.pl",
        },
        {
          name: "Fortuna",
          baseUrl: "https://www.ifortuna.pl",
        },
        {
          name: "Betclic",
          baseUrl: "https://www.betclic.pl",
        },
        {
          name: "Superbet",
          baseUrl: "https://www.superbet.pl",
        },
        {
          name: "LVBET",
          baseUrl: "https://www.lvbet.pl",
        },
      ])
      .returning();

    console.log(`✅ Created ${sites.length} betting sites`);

    // Insert NBA games
    console.log("🏀 Seeding NBA games...");
    const now = new Date();
    const games = await db
      .insert(gamesTable)
      .values([
        {
          homeTeam: "Los Angeles Lakers",
          awayTeam: "Boston Celtics",
          timestamp: new Date(now.getTime() + 2 * 60 * 60 * 1000), // 2 hours from now
        },
        {
          homeTeam: "Golden State Warriors",
          awayTeam: "Phoenix Suns",
          timestamp: new Date(now.getTime() + 4 * 60 * 60 * 1000), // 4 hours from now
        },
        {
          homeTeam: "Milwaukee Bucks",
          awayTeam: "Miami Heat",
          timestamp: new Date(now.getTime() + 6 * 60 * 60 * 1000), // 6 hours from now
        },
        {
          homeTeam: "Brooklyn Nets",
          awayTeam: "Philadelphia 76ers",
          timestamp: new Date(now.getTime() + 24 * 60 * 60 * 1000), // Tomorrow
        },
        {
          homeTeam: "Denver Nuggets",
          awayTeam: "Dallas Mavericks",
          timestamp: new Date(now.getTime() + 26 * 60 * 60 * 1000), // Tomorrow + 2 hours
        },
        {
          homeTeam: "Chicago Bulls",
          awayTeam: "Oklahoma City Thunder",
          timestamp: new Date(now.getTime() + 28 * 60 * 60 * 1000), // Tomorrow + 4 hours
        },
      ])
      .returning();

    console.log(`✅ Created ${games.length} NBA games`);

    // Insert game links (create links for each game on different betting sites)
    console.log("🔗 Seeding game links...");
    const gameLinks = [];

    for (const game of games) {
      // Create 2-4 links per game (not all sites have all games)
      const numLinks = Math.floor(Math.random() * 3) + 2; // Random 2-4
      const selectedSites = sites
        .sort(() => 0.5 - Math.random())
        .slice(0, numLinks);

      for (const site of selectedSites) {
        gameLinks.push({
          gameId: game.id,
          siteId: site.id,
          url: `${site.baseUrl}/nba/${game.homeTeam.toLowerCase().replace(/\s+/g, "-")}-vs-${game.awayTeam.toLowerCase().replace(/\s+/g, "-")}`,
        });
      }
    }

    await db.insert(gameLinksTable).values(gameLinks);

    console.log(`✅ Created ${gameLinks.length} game links`);

    console.log("🎉 Seed completed successfully!");
    console.log("\nSummary:");
    console.log(`  - ${sites.length} betting sites`);
    console.log(`  - ${games.length} games`);
    console.log(`  - ${gameLinks.length} game links`);
  } catch (error) {
    console.error("❌ Seed failed:", error);
    throw error;
  } finally {
    await client.end();
  }
}

// Run the seed
seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
