import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Upload } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { EditCategoryDialog } from "@/components/categories/edit-category-dialog";
import { requireUser } from "@/lib/session";
import { categoryOverview } from "@/db/queries/categories";
import { formatSen } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Categories" };

const monthShort = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const monthRange = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Whole ringgit, like the design's table: 164400 → "1,644". */
const rm = (sen: number) => Math.round(sen / 100).toLocaleString("en-MY");

export default function CategoriesPage({ searchParams }: PageProps<"/categories">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Categories" subtitle="Spending by category, month by month, against your budgets" />
          <div className="h-150 animate-pulse rounded-xl bg-card" aria-hidden />
        </>
      }
    >
      <CategoriesView searchParams={searchParams} />
    </Suspense>
  );
}

async function CategoriesView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const params = await searchParams;
  const { hasData, months, rows, uncategorised, totals } = await categoryOverview(user.id);
  const editing = typeof params.edit === "string" && uuid.test(params.edit) ? rows.find((r) => r.id === params.edit) : undefined;

  // Cards: categories with a budget or spending in the last 6 months, biggest spenders first.
  const cards = rows
    .filter((r) => r.budgetSen !== null || r.averageSen > 0)
    .sort((a, b) => b.spentSen - a.spentSen || b.averageSen - a.averageSen);
  const idle = rows.filter((r) => r.budgetSen === null && r.averageSen === 0);
  const tableRows = rows.filter((r) => r.averageSen > 0).sort((a, b) => b.averageSen - a.averageSen);
  const thisMonth = monthRange.format(utc(months.at(-1)!));

  return (
    <>
      <PageHeader
        title="Categories"
        subtitle="Spending by category, month by month, against your budgets"
        actions={
          <Button asChild className="h-11">
            <Link href="/import">
              <Upload className="size-5" strokeWidth={1.5} aria-hidden />
              Import data
            </Link>
          </Button>
        }
      />

      <section aria-labelledby="budgets-title" className="flex flex-col gap-4">
        <h2 id="budgets-title" className="sr-only">Budgets for {thisMonth}</h2>
        {cards.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-muted-foreground shadow-s">
            {hasData ? "No spending in the last 6 months yet." : "Import your transactions to see spending by category."}
          </p>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/categories?edit=${c.id}`}
                  scroll={false}
                  className="flex h-full flex-col gap-3 rounded-xl border bg-card p-5 shadow-s transition-shadow hover:shadow-m focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="flex items-center gap-2">
                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: c.colour }} aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-bold">{c.name}</span>
                    {c.status && (
                      <span className={cn("flex items-center gap-1 text-muted-foreground", c.status.over && "font-bold text-destructive")}>
                        {c.status.over && <AlertTriangle className="size-4" strokeWidth={2} aria-hidden />}
                        {Number.isFinite(c.status.percent) ? `${Math.round(c.status.percent)}%` : "Over"}
                      </span>
                    )}
                  </span>
                  <span className="flex items-baseline gap-2">
                    <span className="font-mono text-h2 font-bold">{formatSen(c.spentSen)}</span>
                    <span className="text-muted-foreground">
                      {c.status ? `of ${formatSen(c.status.limitSen)}` : "No budget"}
                    </span>
                  </span>
                  {c.status && (
                    <span className="h-2 rounded-full bg-surface" aria-hidden>
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.min(100, c.status.percent)}%`,
                          backgroundColor: c.status.over ? "var(--destructive)" : c.colour,
                        }}
                      />
                    </span>
                  )}
                  <span className="text-small text-muted-foreground">
                    {c.status
                      ? c.status.over
                        ? `${formatSen(-c.status.leftSen)} over`
                        : `${formatSen(c.status.leftSen)} left`
                      : "Set a budget"}
                    {` · 6-month avg ${formatSen(Math.round(c.averageSen))}`}
                    {c.status && c.status.carriedSen > 0 && ` · includes ${formatSen(c.status.carriedSen)} carried over`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {idle.length > 0 && (
          <p className="text-muted-foreground">
            Set a budget:{" "}
            {idle.map((c, i) => (
              <span key={c.id}>
                {i > 0 && ", "}
                <Link href={`/categories?edit=${c.id}`} scroll={false} className="text-foreground underline focus-visible:outline-2 focus-visible:outline-ring">
                  {c.name}
                </Link>
              </span>
            ))}
          </p>
        )}
      </section>

      <section aria-labelledby="monthly-title" className="flex flex-col gap-4 rounded-xl border bg-card p-6 shadow-s">
        <div>
          <h2 id="monthly-title" className="text-h3 font-bold">Monthly by category</h2>
          <p className="text-muted-foreground">
            Spending per category, {monthRange.format(utc(months[0]))} – {thisMonth} (RM)
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead className="text-small uppercase text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="py-2 pr-4 text-left font-normal">Category</th>
                {months.map((m) => (
                  <th key={m} scope="col" className="px-2 py-2 font-normal">{monthShort.format(utc(m))}</th>
                ))}
                <th scope="col" className="py-2 pl-2 font-normal">Average</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {[...tableRows, ...(uncategorised.averageSen > 0 ? [{ id: "none", name: "Uncategorised", colour: null, ...uncategorised }] : [])].map((r) => (
                <tr key={r.id} className="border-b">
                  <th scope="row" className="py-3 pr-4 text-left font-sans font-normal">
                    <span className="flex items-center gap-2">
                      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: r.colour ?? "var(--muted-foreground)" }} aria-hidden />
                      {r.id === "none" ? (
                        r.name
                      ) : (
                        <Link href={`/categories?edit=${r.id}`} scroll={false} className="hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                          {r.name}
                        </Link>
                      )}
                    </span>
                  </th>
                  {r.monthly.map((v, i) => (
                    <td key={months[i]} className={cn("px-2 py-3", v === 0 && "text-muted-foreground")}>
                      {v === 0 ? "–" : rm(v)}
                    </td>
                  ))}
                  <td className="py-3 pl-2 font-bold">{rm(r.averageSen)}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <th scope="row" className="py-3 pr-4 text-left font-sans">Total</th>
                {totals.monthly.map((v, i) => (
                  <td key={months[i]} className="px-2 py-3">{rm(v)}</td>
                ))}
                <td className="py-3 pl-2">{rm(totals.averageSen)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {editing && (
        <EditCategoryDialog
          key={editing.id}
          closeHref="/categories"
          category={{
            id: editing.id,
            name: editing.name,
            colour: editing.colour,
            budgetSen: editing.budgetSen,
            rollover: editing.rollover,
            alertAt90: editing.alertAt90,
            averageSen: editing.averageSen,
          }}
        />
      )}
    </>
  );
}
