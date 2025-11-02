import {
  sessionsTable,
  userAccountsTable,
  usersTable,
  verificationsTable,
} from "@comparison/database";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    usePlural: true,
    schema: {
      users: usersTable,
      user_accounts: userAccountsTable,
      sessions: sessionsTable,
      verifications: verificationsTable,
    },
  }),
  account: {
    modelName: "user_account",
  },
  emailAndPassword: {
    enabled: true,
  },
});
