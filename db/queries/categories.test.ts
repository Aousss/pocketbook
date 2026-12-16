// Integration test: needs a real Postgres in DATABASE_URL (.env / .env.local). Skipped otherwise.
import { loadEnvConfig } from "@next/env";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

loadEnvConfig(process.cwd());

describe.skipIf(!process.env.DATABASE_URL)("category queries", async () => {
  const { and, eq, inArray } = await import("drizzle-orm");
  const { db } = await import("@/db");
  const { categories, transactions, user } = await import("@/db/schema");
  const q = await import("./categories");

  const me = `test-${randomUUID()}`;
  const other = `test-${randomUUID()}`;
  let food: string, rent: string, theirs: string;
  const changes = { name: "Food", colour: "#514de2", budgetSen: 10000, rollover: true, alertAt90: true };

  beforeAll(async () => {
    await db.insert(user).values([
      { id: me, name: "Me", email: `${me}@example.com` },
      { id: other, name: "Other", email: `${other}@example.com` },
    ]);
    [{ id: food }, { id: rent }, { id: theirs }] = await db
      .insert(categories)
      .values([
        { userId: me, name: "Food", colour: "#000" },
        { userId: me, name: "Rent", colour: "#000" },
        { userId: other, name: "Food", colour: "#000" },
      ])
      .returning({ id: categories.id });
    const row = (date: string, amountSen: number, categoryId: string | null, extra: object = {}) => ({
      userId: me, date, description: date, amountSen, categoryId, hash: randomUUID(),
      type: amountSen > 0 ? ("income" as const) : ("expense" as const), ...extra,
    });
    await db.insert(transactions).values([
      row("2026-11-10", -6000, food),
      row("2026-12-02", -8000, food),
      row("2026-12-03", -1500, food),
      row("2026-12-04", -99999, food, { excluded: true }), // left out
      row("2026-12-05", 500000, null), // income, left out of spending
      row("2026-12-06", -700, null),
      row("2026-12-07", -50000, rent),
    ]);
  });
  afterAll(async () => {
    await db.delete(user).where(inArray(user.id, [me, other]));
  });

  it("sums expenses per category per month, uncategorised included", async () => {
    const m = await q.monthlyCategorySpending(me, { start: "2026-11-01", end: "2026-12-31" });
    expect(m.get(`${food}|2026-11-01`)).toBe(6000);
    expect(m.get(`${food}|2026-12-01`)).toBe(9500);
    expect(m.get("none|2026-12-01")).toBe(700);
  });

  it("updates a category and rolls last month's leftover into the budget", async () => {
    expect(await q.updateCategory(me, food, changes)).toBe("ok");
    const { months, rows, totals } = await q.categoryOverview(me);
    expect(months.at(-1)).toBe("2026-12-01");
    const f = rows.find((r) => r.id === food)!;
    // 100.00 budget + 40.00 left over from November = 140.00; 95.00 spent.
    expect(f.status).toMatchObject({ limitSen: 14000, carriedSen: 4000, over: false });
    expect(totals.monthly.at(-1)).toBe(9500 + 50000 + 700);
    // Data starts in November, so the average covers Nov and Dec only.
    expect(f.averageSen).toBe((6000 + 9500) / 2);
  });

  it("refuses a duplicate name, case-insensitive, and another user's category", async () => {
    expect(await q.updateCategory(me, rent, { ...changes, name: "FOOD" })).toBe("duplicate");
    expect(await q.updateCategory(me, theirs, { ...changes, name: "Mine now" })).toBe("missing");
    expect(await q.deleteCategory(me, theirs)).toBe(false);
  });

  it("deletes a category and leaves its transactions uncategorised", async () => {
    expect(await q.deleteCategory(me, rent)).toBe(true);
    const left = await db.select({ categoryId: transactions.categoryId }).from(transactions).where(and(eq(transactions.userId, me), eq(transactions.amountSen, -50000)));
    expect(left).toEqual([{ categoryId: null }]);
  });
});
