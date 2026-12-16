// Integration test: needs a real Postgres in DATABASE_URL (.env / .env.local). Skipped otherwise.
import { loadEnvConfig } from "@next/env";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

loadEnvConfig(process.cwd());

describe.skipIf(!process.env.DATABASE_URL)("transaction queries", async () => {
  const { eq, inArray } = await import("drizzle-orm");
  const { db } = await import("@/db");
  const { categories, transactions, user } = await import("@/db/schema");
  const q = await import("./transactions");
  const { parseFilters } = await import("@/lib/transactions/filters");

  const me = `test-${randomUUID()}`;
  const other = `test-${randomUUID()}`;
  let food = "";
  let otherTx = "";

  beforeAll(async () => {
    await db.insert(user).values([
      { id: me, name: "Me", email: `${me}@example.com` },
      { id: other, name: "Other", email: `${other}@example.com` },
    ]);
    [{ id: food }] = await db.insert(categories).values({ userId: me, name: "Food", colour: "#000" }).returning({ id: categories.id });
    const base = { type: "expense" as const, hash: "" };
    await db.insert(transactions).values([
      { ...base, userId: me, date: "2026-12-10", description: "Nasi lemak 50% off", amountSen: -800, categoryId: food, account: "Cash", hash: "a" },
      { ...base, userId: me, date: "2026-12-11", description: "Coffee", amountSen: -1200, account: "Bank Islam", hash: "b" },
      { ...base, userId: me, date: "2026-12-12", description: "Salary", amountSen: 500000, type: "income", account: "Bank Islam", hash: "c" },
      { ...base, userId: me, date: "2026-12-13", description: "To savings", amountSen: -100000, excluded: true, hash: "d" },
    ]);
    [{ id: otherTx }] = await db
      .insert(transactions)
      .values({ ...base, userId: other, date: "2026-12-10", description: "Secret", amountSen: -1, hash: "x" })
      .returning({ id: transactions.id });
  });
  afterAll(async () => {
    await db.delete(user).where(inArray(user.id, [me, other]));
  });

  it("sums income and expenses, leaving out excluded rows", async () => {
    const s = await q.summarizeTransactions(me, parseFilters({}));
    expect(s).toMatchObject({ count: 4, incomeSen: 500000, incomeCount: 1, expenseSen: -2000, expenseCount: 2, firstDate: "2026-12-10", lastDate: "2026-12-13" });
  });

  it("filters by search (wildcards literal), category, account and type", async () => {
    const names = async (params: Record<string, string>) =>
      (await q.listTransactions(me, parseFilters(params))).map((r) => r.description);
    expect(await names({ q: "50%" })).toEqual(["Nasi lemak 50% off"]);
    expect(await names({ q: "%" })).toEqual(["Nasi lemak 50% off"]);
    expect(await names({ category: food })).toEqual(["Nasi lemak 50% off"]);
    expect(await names({ category: "none", type: "expense" })).toEqual(["To savings", "Coffee"]);
    expect(await names({ account: "Bank Islam" })).toEqual(["Salary", "Coffee"]);
    expect(await q.listAccounts(me)).toEqual(["Bank Islam", "Cash"]);
  });

  it("never shows, edits or deletes another user's transaction", async () => {
    expect(await q.getTransaction(me, otherTx)).toBeNull();
    const changes = { categoryId: null, account: null, date: "2026-01-01", note: "hacked", excluded: true };
    expect(await q.updateTransaction(me, otherTx, changes)).toBe(false);
    expect(await q.deleteTransaction(me, otherTx)).toBe(false);
    const [still] = await db.select().from(transactions).where(eq(transactions.id, otherTx));
    expect(still).toMatchObject({ note: null, excluded: false });
    expect(await q.categoryBelongsToUser(other, food)).toBe(false);
  });

  it("updates and deletes own transactions", async () => {
    const [row] = await q.listTransactions(me, parseFilters({ q: "Coffee" }));
    const changes = { categoryId: food, account: "Cash", date: "2026-12-01", note: "Morning", excluded: false };
    expect(await q.updateTransaction(me, row.id, changes)).toBe(true);
    expect(await q.getTransaction(me, row.id)).toMatchObject({ ...changes });
    expect(await q.deleteTransaction(me, row.id)).toBe(true);
    expect(await q.getTransaction(me, row.id)).toBeNull();
  });
});
