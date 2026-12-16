import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";

// Starting categories for a new account, from the design.
const defaultCategories = [
  { name: "Housing", colour: "#514de2" },
  { name: "Food & dining", colour: "#007a6d" },
  { name: "Transport", colour: "#3b82f6" },
  { name: "Shopping", colour: "#f59e0b" },
  { name: "Bills & utilities", colour: "#e11d48" },
  { name: "Income", colour: "#16a34a" },
  { name: "Other", colour: "#626a74" },
];

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      rateLimit: schema.rateLimit,
    },
  }),
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  rateLimit: { enabled: true, storage: "database" },
  databaseHooks: {
    user: {
      create: {
        after: async (newUser) => {
          await db.transaction(async (tx) => {
            await tx.insert(schema.categories).values(
              defaultCategories.map((c) => ({ ...c, userId: newUser.id })),
            );
            await tx.insert(schema.settings).values({ userId: newUser.id });
          });
        },
      },
    },
  },
  plugins: [nextCookies()], // must be last: lets server actions set auth cookies
});
