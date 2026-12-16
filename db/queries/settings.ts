import "server-only";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, imports, settings, transactions } from "@/db/schema";

// Every function takes the signed-in user's id. Never pass an id from the browser.

export type ImportRules = { autoCategorise: boolean; ignoreTransfers: boolean };

/** The user's import rules; defaults if the settings row is missing. */
export async function getImportRules(userId: string): Promise<ImportRules> {
  const [row] = await db
    .select({ autoCategorise: settings.autoCategorise, ignoreTransfers: settings.ignoreTransfers })
    .from(settings)
    .where(eq(settings.userId, userId));
  return row ?? { autoCategorise: true, ignoreTransfers: true };
}

export async function saveImportRules(userId: string, rules: ImportRules) {
  await db
    .insert(settings)
    .values({ userId, ...rules })
    .onConflictDoUpdate({ target: settings.userId, set: rules });
}

export async function dataSummary(userId: string) {
  const [[tx], [im]] = await Promise.all([
    db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(transactions).where(eq(transactions.userId, userId)),
    db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(imports).where(eq(imports.userId, userId)),
  ]);
  return { transactions: tx.count, imports: im.count };
}

/** Every transaction, oldest first, with its category name, for the CSV export. */
export function exportRows(userId: string) {
  return db
    .select({
      date: transactions.date,
      description: transactions.description,
      amountSen: transactions.amountSen,
      type: transactions.type,
      category: categories.name,
      account: transactions.account,
      note: transactions.note,
      excluded: transactions.excluded,
    })
    .from(transactions)
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(eq(transactions.userId, userId))
    .orderBy(asc(transactions.date), desc(transactions.amountSen));
}

/** Removes every transaction and import. Categories and budgets stay. */
export async function deleteAllData(userId: string) {
  return db.transaction(async (tx) => {
    const deleted = await tx.delete(transactions).where(eq(transactions.userId, userId)).returning({ id: transactions.id });
    await tx.delete(imports).where(eq(imports.userId, userId));
    return deleted.length;
  });
}
