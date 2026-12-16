import "server-only";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, transactions } from "@/db/schema";
import type { Range } from "@/lib/dashboard/periods";

// Every function takes the signed-in user's id. Rows left out of reports are never summed.

const included = (userId: string) => and(eq(transactions.userId, userId), eq(transactions.excluded, false));
const inRange = (r: Range) => and(gte(transactions.date, r.start), lte(transactions.date, r.end));
const incomeSum = sql<number>`coalesce(sum(${transactions.amountSen}) filter (where ${transactions.type} = 'income'), 0)::bigint`.mapWith(Number);
// Expenses are stored negative; the dashboard shows them as positive amounts.
const expenseSum = sql<number>`coalesce(-sum(${transactions.amountSen}) filter (where ${transactions.type} = 'expense'), 0)::bigint`.mapWith(Number);

/** How much data there is, and the latest date the dashboard anchors on. */
export async function dataExtent(userId: string) {
  const [row] = await db
    .select({
      count: sql<number>`count(*)`.mapWith(Number),
      firstDate: sql<string | null>`min(${transactions.date})`,
      lastDate: sql<string | null>`max(${transactions.date})`,
    })
    .from(transactions)
    .where(eq(transactions.userId, userId));
  return row;
}

export async function totals(userId: string, range: Range) {
  const [row] = await db
    .select({ income: incomeSum, expenses: expenseSum })
    .from(transactions)
    .where(and(included(userId), inRange(range)));
  return row;
}

/** Income and expenses per bucket ("month" or "week"), keyed by the bucket's first day. */
export async function cashFlow(userId: string, unit: "month" | "week", range: Range) {
  // Inlined (not a parameter) so SELECT and GROUP BY are the same expression. Only "month" | "week".
  const trunc = sql.raw(unit === "week" ? "'week'" : "'month'");
  const bucket = sql<string>`to_char(date_trunc(${trunc}, ${transactions.date}::timestamp), 'YYYY-MM-DD')`;
  const rows = await db
    .select({ bucket, income: incomeSum, expenses: expenseSum })
    .from(transactions)
    .where(and(included(userId), inRange(range)))
    .groupBy(bucket);
  return new Map(rows.map((r) => [r.bucket, r]));
}

/** Spending per category in a range, largest first. Uncategorised rows have a null id. */
export function spendingByCategory(userId: string, range: Range) {
  const spent = sql<number>`-sum(${transactions.amountSen})::bigint`.mapWith(Number);
  return db
    .select({ id: categories.id, name: categories.name, colour: categories.colour, spent })
    .from(transactions)
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(included(userId), inRange(range), eq(transactions.type, "expense")))
    .groupBy(categories.id, categories.name, categories.colour)
    .orderBy(desc(spent));
}

export function recentTransactions(userId: string, limit = 6) {
  return db
    .select({
      id: transactions.id,
      date: transactions.date,
      description: transactions.description,
      amountSen: transactions.amountSen,
      type: transactions.type,
      excluded: transactions.excluded,
      categoryName: categories.name,
      categoryColour: categories.colour,
    })
    .from(transactions)
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(eq(transactions.userId, userId))
    .orderBy(desc(transactions.date), desc(transactions.createdAt), desc(transactions.sourceRow))
    .limit(limit);
}
