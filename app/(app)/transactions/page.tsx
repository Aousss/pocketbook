import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Upload } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { CategoryChip } from "@/components/category-chip";
import { PeriodFilter, TransactionFilterBar } from "@/components/transactions/filters";
import { TransactionSheet } from "@/components/transactions/transaction-sheet";
import { requireUser } from "@/lib/session";
import {
  getTransaction,
  listAccounts,
  listCategories,
  listTransactions,
  summarizeTransactions,
} from "@/db/queries/transactions";
import { filtersToHref, pageSize, parseFilters } from "@/lib/transactions/filters";
import { formatCount, formatDate, formatDateRange, formatSen } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Transactions" };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Transactions" subtitle="Loading your transactions…" />
          <div className="h-125 animate-pulse rounded-xl bg-card" aria-hidden />
        </>
      }
    >
      <TransactionsView searchParams={searchParams} />
    </Suspense>
  );
}

async function TransactionsView({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const filters = parseFilters(params);
  const txId = typeof params.tx === "string" && uuid.test(params.tx) ? params.tx : null;

  const [summary, rows, categories, accounts, selected] = await Promise.all([
    summarizeTransactions(user.id, filters),
    listTransactions(user.id, filters),
    listCategories(user.id),
    listAccounts(user.id),
    txId ? getTransaction(user.id, txId) : null,
  ]);

  const total = summary.count;
  const net = summary.incomeSen + summary.expenseSen;
  const filtered = Boolean(filters.q || filters.categoryId || filters.account || filters.type || filters.period !== "all");
  const from = (filters.page - 1) * pageSize;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const here = filtersToHref(filters);

  const cards = [
    {
      label: "Total income",
      value: formatSen(summary.incomeSen, { sign: true }),
      tone: "text-success",
      detail: `${formatCount(summary.incomeCount)} ${summary.incomeCount === 1 ? "transaction" : "transactions"}`,
    },
    {
      label: "Total expenses",
      value: formatSen(summary.expenseSen),
      tone: "text-destructive",
      detail: `${formatCount(summary.expenseCount)} ${summary.expenseCount === 1 ? "transaction" : "transactions"}`,
    },
    {
      label: "Net",
      value: formatSen(net, { sign: true }),
      tone: "",
      detail:
        summary.incomeSen > 0
          ? `${((net / summary.incomeSen) * 100).toFixed(1)}% of income saved`
          : "No income in this period",
    },
  ];

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle={
          total === 0
            ? filtered
              ? "No transactions match these filters"
              : "No transactions yet"
            : `${formatCount(total)} ${total === 1 ? "transaction" : "transactions"}${
                summary.firstDate && summary.lastDate
                  ? ` · ${formatDateRange(summary.firstDate, summary.lastDate)}`
                  : ""
              }`
        }
        actions={
          <>
            <PeriodFilter filters={filters} />
            <Button asChild className="h-11">
              <Link href="/import">
                <Upload className="size-5" strokeWidth={1.5} aria-hidden />
                Import data
              </Link>
            </Button>
          </>
        }
      />

      <section aria-label="Totals" className="grid gap-6 md:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="flex flex-col gap-1 rounded-xl border bg-card p-5 shadow-s">
            <p className="text-muted-foreground">{card.label}</p>
            <p className={cn("font-mono text-h2 font-bold", card.tone)}>{card.value}</p>
            <p className="text-small text-muted-foreground">{card.detail}</p>
          </div>
        ))}
      </section>

      <section aria-label="All transactions" className="flex flex-col gap-4 rounded-xl border bg-card p-6 shadow-s">
        <TransactionFilterBar filters={filters} categories={categories} accounts={accounts} />

        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <p className="font-bold">{filtered ? "No transactions match these filters" : "No transactions yet"}</p>
            <p className="text-muted-foreground">
              {filtered ? "Try a different search or clear the filters." : "Import a file from your tracking app to see it here."}
            </p>
            <Button asChild variant="outline" className="h-11">
              {filtered ? <Link href="/transactions">Clear filters</Link> : <Link href="/import">Import data</Link>}
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="text-small uppercase text-muted-foreground">
                  <tr className="border-b">
                    <th scope="col" className="py-2 pr-4 font-normal">Date</th>
                    <th scope="col" className="py-2 pr-4 font-normal">Description</th>
                    <th scope="col" className="py-2 pr-4 font-normal">Category</th>
                    <th scope="col" className="py-2 pr-4 font-normal">Account</th>
                    <th scope="col" className="py-2 text-right font-normal">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      className={cn("border-b last:border-0 hover:bg-surface", row.excluded && "text-muted-foreground")}
                    >
                      <td className="py-3 pr-4 whitespace-nowrap">{formatDate(row.date)}</td>
                      <td className="max-w-80 py-3 pr-4">
                        <Link
                          href={filtersToHref(filters, { tx: row.id })}
                          scroll={false}
                          className="block truncate font-bold hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          {row.description}
                        </Link>
                        {row.excluded && <span className="text-small">Left out of reports</span>}
                      </td>
                      <td className="py-3 pr-4">
                        <CategoryChip name={row.categoryName} colour={row.categoryColour} />
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">{row.account ?? "—"}</td>
                      <td
                        className={cn(
                          "py-3 text-right font-mono whitespace-nowrap",
                          !row.excluded && (row.type === "income" ? "text-success" : "text-destructive"),
                        )}
                      >
                        {formatSen(row.amountSen, { sign: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <nav aria-label="Pages" className="flex items-center justify-between gap-4 border-t pt-4">
              <p className="text-muted-foreground">
                Showing {formatCount(from + 1)}–{formatCount(from + rows.length)} of {formatCount(total)}
              </p>
              <div className="flex gap-2">
                <PageLink href={filtersToHref({ ...filters, page: filters.page - 1 })} disabled={filters.page <= 1}>
                  Previous
                </PageLink>
                <PageLink href={filtersToHref({ ...filters, page: filters.page + 1 })} disabled={filters.page >= lastPage}>
                  Next
                </PageLink>
              </div>
            </nav>
          </>
        )}
      </section>

      {selected && (
        <TransactionSheet
          key={selected.id}
          transaction={selected}
          categories={categories}
          accounts={accounts}
          closeHref={here}
        />
      )}
    </>
  );
}

function PageLink({ href, disabled, children }: { href: string; disabled: boolean; children: React.ReactNode }) {
  if (disabled) {
    return (
      <Button variant="outline" className="h-11" disabled>
        {children}
      </Button>
    );
  }
  return (
    <Button asChild variant="outline" className="h-11">
      <Link href={href}>{children}</Link>
    </Button>
  );
}
