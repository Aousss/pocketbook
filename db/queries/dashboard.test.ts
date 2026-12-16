// Integration test: needs a real Postgres in DATABASE_URL (.env / .env.local). Skipped otherwise.
import { loadEnvConfig } from "@next/env";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

loadEnvConfig(process.cwd());

describe.skipIf(!process.env.DATABASE_URL)("dashboard queries", async () => {
  const { eq } = await import("drizzle-orm");
  const { db } = await import("@/db");
  const { categories, transactions, user } = await import("@/db/schema");
  const q = await import("./dashboard");

  const me = `test-${randomUUID()}`;

  beforeAll(async () => {
    await db.insert(user).values({ id: me, name: "Me", email: `${me}@example.com` });
    const [food] = await db.insert(categories).values({ userId: me, name: "Food", colour: "#000" }).returning();
    const row = (date: string, amountSen: number, extra: object = {}) => ({
      userId: me, date, description: date, amountSen, type: amountSen > 0 ? ("income" as const) : ("expense" as const), hash: randomUUID(), ...extra,
    });
    await db.insert(transactions).values([
      row("2026-11-03", 500000), // Tue, week of 2 Nov
      row("2026-11-05", -1000, { categoryId: food.id }),
      row("2026-11-30", -2000), // Monday, its own week
      row("2026-11-20", -900000, { excluded: true }), // left out of reports
      row("2026-12-01", -500, { categoryId: food.id }),
    ]);
  });
  afterAll(async () => {
    await db.delete(user).where(eq(user.id, me));
  });

  it("reports the data extent", async () => {
    expect(await q.dataExtent(me)).toEqual({ count: 5, firstDate: "2026-11-03", lastDate: "2026-12-01" });
  });

  it("totals a range as positive amounts, without excluded rows", async () => {
    expect(await q.totals(me, { start: "2026-11-01", end: "2026-11-30" })).toEqual({ income: 500000, expenses: 3000 });
  });

  it("buckets by month and by Monday-start week", async () => {
    const months = await q.cashFlow(me, "month", { start: "2026-11-01", end: "2026-12-31" });
    expect(months.get("2026-11-01")).toMatchObject({ income: 500000, expenses: 3000 });
    expect(months.get("2026-12-01")).toMatchObject({ income: 0, expenses: 500 });
    const weeks = await q.cashFlow(me, "week", { start: "2026-11-01", end: "2026-12-06" });
    expect([...weeks.keys()].sort()).toEqual(["2026-11-02", "2026-11-30"]);
    expect(weeks.get("2026-11-30")?.expenses).toBe(2500);
  });

  it("groups spending by category, uncategorised included, largest first", async () => {
    const rows = await q.spendingByCategory(me, { start: "2026-11-01", end: "2026-11-30" });
    expect(rows.map((r) => [r.name, r.spent])).toEqual([[null, 2000], ["Food", 1000]]);
  });
});
