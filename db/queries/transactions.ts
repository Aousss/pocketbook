import "server-only";
import { and, asc, count, desc, eq, gte, ilike, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, imports, transactions } from "@/db/schema";
import {
  escapeLike,
  pageSize,
  periodStart,
  type TransactionFilters,
} from "@/lib/transactions/filters";

// Every function takes the signed-in user's id. Never pass an id from the browser.

function whereFor(userId: string, f: TransactionFilters, today = new Date()) {
  const conditions: SQL[] = [eq(transactions.userId, userId)];
  if (f.q) {
    const pattern = `%${escapeLike(f.q)}%`;
    conditions.push(or(ilike(transactions.description, pattern), ilike(transactions.note, pattern))!);
  }
  if (f.categoryId === "none") conditions.push(isNull(transactions.categoryId));
  else if (f.categoryId) conditions.push(eq(transactions.categoryId, f.categoryId));
  if (f.account) conditions.push(eq(transactions.account, f.account));
  if (f.type) conditions.push(eq(transactions.type, f.type));
  const start = periodStart(f.period, today);
  if (start) conditions.push(gte(transactions.date, start));
  return and(...conditions);
}

/** Totals for the summary cards. Rows left out of reports are counted but not summed. */
export async function summarizeTransactions(userId: string, f: TransactionFilters) {
  const included = sql`not ${transactions.excluded}`;
  const [row] = await db
    .select({
      count: count(),
      firstDate: sql<string | null>`min(${transactions.date})`,
      lastDate: sql<string | null>`max(${transactions.date})`,
      incomeSen: sql<number>`coalesce(sum(${transactions.amountSen}) filter (where ${transactions.type} = 'income' and ${included}), 0)::bigint`.mapWith(Number),
      incomeCount: sql<number>`count(*) filter (where ${transactions.type} = 'income' and ${included})`.mapWith(Number),
      expenseSen: sql<number>`coalesce(sum(${transactions.amountSen}) filter (where ${transactions.type} = 'expense' and ${included}), 0)::bigint`.mapWith(Number),
      expenseCount: sql<number>`count(*) filter (where ${transactions.type} = 'expense' and ${included})`.mapWith(Number),
    })
    .from(transactions)
    .where(whereFor(userId, f));
  return row;
}

export async function listTransactions(userId: string, f: TransactionFilters) {
  return db
    .select({
      id: transactions.id,
      date: transactions.date,
      description: transactions.description,
      amountSen: transactions.amountSen,
      type: transactions.type,
      account: transactions.account,
      excluded: transactions.excluded,
      categoryName: categories.name,
      categoryColour: categories.colour,
    })
    .from(transactions)
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(whereFor(userId, f))
    .orderBy(desc(transactions.date), desc(transactions.createdAt), desc(transactions.sourceRow))
    .limit(pageSize)
    .offset((f.page - 1) * pageSize);
}

export async function getTransaction(userId: string, id: string) {
  const [row] = await db
    .select({
      id: transactions.id,
      date: transactions.date,
      description: transactions.description,
      amountSen: transactions.amountSen,
      type: transactions.type,
      categoryId: transactions.categoryId,
      account: transactions.account,
      note: transactions.note,
      excluded: transactions.excluded,
      sourceRow: transactions.sourceRow,
      fileName: imports.fileName,
      importedAt: imports.importedAt,
    })
    .from(transactions)
    .leftJoin(imports, eq(imports.id, transactions.importId))
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)));
  return row ?? null;
}

export function listCategories(userId: string) {
  return db
    .select({ id: categories.id, name: categories.name, colour: categories.colour })
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(asc(categories.name));
}

export async function listAccounts(userId: string) {
  const rows = await db
    .selectDistinct({ account: transactions.account })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), isNotNull(transactions.account)))
    .orderBy(asc(transactions.account));
  return rows.map((r) => r.account!);
}

export async function categoryBelongsToUser(userId: string, categoryId: string) {
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.id, categoryId)));
  return Boolean(row);
}

/** Edits the fields the details panel shows. The duplicate key (hash) is left as imported,
 *  so re-importing the original file still skips this row after an edit. */
export async function updateTransaction(
  userId: string,
  id: string,
  changes: { categoryId: string | null; account: string | null; date: string; note: string | null; excluded: boolean },
) {
  const updated = await db
    .update(transactions)
    .set(changes)
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .returning({ id: transactions.id });
  return updated.length > 0;
}

export async function deleteTransaction(userId: string, id: string) {
  const deleted = await db
    .delete(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .returning({ id: transactions.id });
  return deleted.length > 0;
}
