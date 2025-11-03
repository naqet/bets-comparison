import { db } from "$lib/server/db";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async () => {
  const games = await db.query.gamesTable.findMany({
    with: {
      links: true,
    },
  });
  return {
    games,
  };
};
