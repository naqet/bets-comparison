import { createDbClient } from "@comparison/database";
import { DATABASE_URL } from "$env/static/private";

export const db = createDbClient(DATABASE_URL);
