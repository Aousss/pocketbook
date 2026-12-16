// Integration test: needs a real Postgres in DATABASE_URL (.env / .env.local). Skipped otherwise.
import { loadEnvConfig } from "@next/env";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

loadEnvConfig(process.cwd());

describe.skipIf(!process.env.DATABASE_URL)("settings queries", async () => {
  const { eq, inArray } = await import("drizzle-orm");
  const { db } = await import("@/db");
  const { categories, imports, transactions, user } = await import("@/db/schema");
  const q = await import("./settings");

  const me = `test-${randomUUID()}`;
  const other = `test-${randomUUID()}`;
  const row = (userId: string, amountSen: number, extra: object = {}) => ({
    userId, date: "2026-12-01", description: "x", amountSen, hash: randomUUID(),
    type: amountSen > 0 ? ("income" as const) : ("expense" as const), ...extra,
  });

  beforeAll(async () => {
    await db.insert(user).values([
      { id: me, name: "Me", email: `${me}@example.com` },
      { id: other, name: "Other", email: `${other}@example.com` },
    ]);
    const [food] = await db.insert(categories).values({ userId: me, name: "Food", colour: "#000" }).returning();
    const [imp] = await db
      .insert(imports)
      .values({ userId: me, fileName: "a.csv", rowCount: 2, newCount: 2, duplicateCount: 0, autoCategorisedCount: 0 })
      .returning();
    await db.insert(transactions).values([
      row(me, -1250, { categoryId: food.id, importId: imp.id, description: "=cmd" }),
      row(me, 500000, { importId: imp.id }),
      row(other, -100),
    ]);
  });
  afterAll(async () => {
    await db.delete(user).where(inArray(user.id, [me, other]));
  });

  it("returns default import rules, then saves them without a settings row", async () => {
    expect(await q.getImportRules(me)).toEqual({ autoCategorise: true, ignoreTransfers: true });
    await q.saveImportRules(me, { autoCategorise: false, ignoreTransfers: true });
    await q.saveImportRules(me, { autoCategorise: false, ignoreTransfers: false });
    expect(await q.getImportRules(me)).toEqual({ autoCategorise: false, ignoreTransfers: false });
  });

  it("counts and exports only the user's own data", async () => {
    expect(await q.dataSummary(me)).toEqual({ transactions: 2, imports: 1 });
    const rows = await q.exportRows(me);
    expect(rows.map((r) => [r.amountSen, r.category])).toEqual([[500000, null], [-1250, "Food"]]);
  });

  it("deletes transactions and imports, keeps categories and other users' data", async () => {
    expect(await q.deleteAllData(me)).toBe(2);
    expect(await q.dataSummary(me)).toEqual({ transactions: 0, imports: 0 });
    expect(await db.select().from(categories).where(eq(categories.userId, me))).toHaveLength(1);
    expect(await q.dataSummary(other)).toEqual({ transactions: 1, imports: 0 });
  });
});
