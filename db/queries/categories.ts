import "server-only";
import { and, asc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, transactions } from "@/db/schema";
import { lastMonths, periodRanges, type Range } from "@/lib/dashboard/periods";
import { average, budgetStatus } from "@/lib/categories/budget";
import { dataExtent } from "./dashboard";

// Every function takes the signed-in user's id. Never pass an id from the browser.

export function listCategoryBudgets(userId: string) {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      colour: categories.colour,
      budgetSen: categories.budgetSen,
      rollover: categories.rollover,
      alertAt90: categories.alertAt90,
    })
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(asc(categories.name));
}

/** Spending per category per month ("YYYY-MM-01"). Uncategorised rows have a null id. */
export async function monthlyCategorySpending(userId: string, range: Range) {
  const month = sql<string>`to_char(date_trunc('month', ${transactions.date}::timestamp), 'YYYY-MM-DD')`;
  const rows = await db
    .select({
      categoryId: transactions.categoryId,
      month,
      spent: sql<number>`-sum(${transactions.amountSen})::bigint`.mapWith(Number),
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.excluded, false),
        eq(transactions.type, "expense"),
        gte(transactions.date, range.start),
        lte(transactions.date, range.end),
      ),
    )
    .groupBy(transactions.categoryId, month);
  // "categoryId|month" → spent
  return new Map(rows.map((r) => [`${r.categoryId ?? "none"}|${r.month}`, r.spent]));
}

export type CategoryChanges = {
  name: string;
  colour: string;
  budgetSen: number | null;
  rollover: boolean;
  alertAt90: boolean;
};

/** "ok", "missing", or "duplicate" when the user already has a category with that name. */
export async function updateCategory(userId: string, id: string, changes: CategoryChanges) {
  const [clash] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, userId), sql`lower(${categories.name}) = lower(${changes.name})`));
  if (clash && clash.id !== id) return "duplicate" as const;
  const updated = await db
    .update(categories)
    .set(changes)
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .returning({ id: categories.id });
  return updated.length ? ("ok" as const) : ("missing" as const);
}

/** Deletes a category. Its transactions stay, uncategorised (foreign key ON DELETE SET NULL). */
export async function deleteCategory(userId: string, id: string) {
  const deleted = await db
    .delete(categories)
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .returning({ id: categories.id });
  return deleted.length > 0;
}

/**
 * Everything the Categories page needs: the last 6 months (ending with the month of the
 * latest transaction), spending per category per month, averages and budget status.
 */
export async function categoryOverview(userId: string) {

  const extent = await dataExtent(userId);
  const anchor = extent.lastDate ?? new Date().toISOString().slice(0, 10);
  const months = lastMonths(anchor, 6);
  const range = { start: months[0], end: periodRanges("month", anchor).current.end };
  const [list, spending] = await Promise.all([listCategoryBudgets(userId), monthlyCategorySpending(userId, range)]);

  // Average only over months that have data, so a short history isn't dragged down by empty months.
  const firstMonth = `${(extent.firstDate ?? anchor).slice(0, 7)}-01`;
  const from = Math.max(0, months.findIndex((m) => m >= firstMonth));
  const avg = (monthly: number[]) => average(monthly.slice(from));

  const row = (id: string | null) => months.map((m) => spending.get(`${id ?? "none"}|${m}`) ?? 0);
  const rows = list.map((c) => {
    const monthly = row(c.id);
    return {
      ...c,
      monthly,
      averageSen: avg(monthly),
      spentSen: monthly.at(-1)!,
      status: budgetStatus({ budgetSen: c.budgetSen, spentSen: monthly.at(-1)!, rollover: c.rollover, previousSpentSen: monthly.at(-2)! }),
    };
  });
  const uncategorised = row(null);
  const totals = months.map((_, i) => rows.reduce((sum, r) => sum + r.monthly[i], uncategorised[i]));
  return {
    hasData: extent.count > 0,
    months,
    rows,
    uncategorised: { monthly: uncategorised, averageSen: avg(uncategorised) },
    totals: { monthly: totals, averageSen: avg(totals) },
  };
}
