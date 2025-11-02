import { db } from "$lib/server/db";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
  const games = await db.query.gamesTable.findMany({
    with: {
      links: true,
    },
  });
  return {
    games,
  };
};
