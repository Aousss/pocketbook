// Integration test: needs a real Postgres in DATABASE_URL (.env / .env.local). Skipped otherwise.
import { loadEnvConfig } from "@next/env";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

loadEnvConfig(process.cwd());
const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("saveImportBatch", async () => {
  const { eq } = await import("drizzle-orm");
  const { db } = await import("@/db");
  const { categories, settings, transactions, user, imports } = await import("@/db/schema");
  const { countExistingKeys, getImport, saveImportBatch } = await import("./imports");
  const { mapRows, rowKey } = await import("@/lib/import/rows");

  const userId = `test-${randomUUID()}`;
  const mapping = { date: 0, description: 1, amount: 2, category: 3, type: 4, account: 5, id: null };
  const file = [
    ["15/12/2026", "Grocer's Market", "186.40", "Food & dining", "Expense", "Maybank Debit"],
    ["14/12/2026", "Salary", "6800", "Income", "Income", "Maybank Savings"],
    ["13/12/2026", "Pet shop", "-40", "Pets", "", ""],
    ["13/12/2026", "To savings", "-500", "Transfer", "", ""],
    ["12/12/2026", "Coffee", "-9.50", "", "", ""],
    ["12/12/2026", "Coffee", "-9.50", "", "", ""],
  ];

  beforeAll(async () => {
    await db.insert(user).values({ id: userId, name: "Test", email: `${userId}@example.com` });
    await db.insert(settings).values({ userId });
    await db.insert(categories).values({ userId, name: "Food & dining", colour: "#000000" });
  });
  afterAll(async () => {
    await db.delete(user).where(eq(user.id, userId)); // cascades to everything else
  });

  it("imports rows, creates new categories, flags transfers, keeps identical rows", async () => {
    const { rows } = mapRows(file, mapping);
    const result = await saveImportBatch(userId, { importId: null, fileName: "dec.csv", totalRows: rows.length, rows });
    expect(result).toMatchObject({ inserted: 6, duplicates: 0, autoCategorised: 0 });

    const names = (await db.select().from(categories).where(eq(categories.userId, userId))).map((c) => c.name);
    expect(names.sort()).toEqual(["Food & dining", "Income", "Pets", "Transfer"]);

    const saved = await db.select().from(transactions).where(eq(transactions.userId, userId));
    expect(saved.find((t) => t.description === "To savings")?.excluded).toBe(true);
    expect(saved.find((t) => t.description === "Salary")?.amountSen).toBe(680000);
    expect(saved.filter((t) => t.description === "Coffee")).toHaveLength(2);
  });

  it("skips everything on re-import and counts duplicates first", async () => {
    const { rows } = mapRows(file, mapping);
    expect(await countExistingKeys(userId, rows.map(rowKey))).toBe(6);
    const result = await saveImportBatch(userId, { importId: null, fileName: "dec.csv", totalRows: rows.length, rows });
    expect(result).toMatchObject({ inserted: 0, duplicates: 6 });
  });

  it("auto-categorises from past transactions with the same description", async () => {
    const { rows } = mapRows([["20/12/2026", "grocer's market", "-50", "", "", ""]], mapping);
    const result = await saveImportBatch(userId, { importId: null, fileName: "jan.csv", totalRows: 1, rows });
    expect(result).toMatchObject({ inserted: 1, autoCategorised: 1 });
    const summary = await getImport(userId, result.importId);
    expect(summary).toMatchObject({ newCount: 1, autoCategorisedCount: 1, firstDate: "2026-12-20" });
  });

  it("refuses to add a batch to another user's import", async () => {
    const [other] = await db.select({ id: imports.id }).from(imports).where(eq(imports.userId, userId)).limit(1);
    const { rows } = mapRows([["21/12/2026", "X", "-1", "", "", ""]], mapping);
    await expect(
      saveImportBatch(`someone-else-${randomUUID()}`, { importId: other.id, fileName: "x.csv", totalRows: 1, rows }),
    ).rejects.toThrow("Import not found");
  });
});
