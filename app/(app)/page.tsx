import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Percent, TrendingDown, TrendingUp, Upload, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { CategoryChip } from "@/components/category-chip";
import { ColumnChart } from "@/components/dashboard/column-chart";
import { requireUser } from "@/lib/session";
import { categoryOverview } from "@/db/queries/categories";
import {
  cashFlow,
  dataExtent,
  recentTransactions,
  spendingByCategory,
  totals,
} from "@/db/queries/dashboard";
import {
  addDays,
  dashboardPeriods,
  isoWeek,
  lastMonths,
  lastWeeks,
  percentChange,
  periodRanges,
  type DashboardPeriod,
} from "@/lib/dashboard/periods";
import { formatCount, formatDateRange, formatSen } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };

const monthName = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);

export default function DashboardPage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Overview" subtitle="Loading your numbers…" />
          <div className="h-150 animate-pulse rounded-xl bg-card" aria-hidden />
        </>
      }
    >
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

function ImportButton() {
  return (
    <Button asChild className="h-11">
      <Link href="/import">
        <Upload className="size-5" strokeWidth={1.5} aria-hidden />
        Import data
      </Link>
    </Button>
  );
}

async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const params = await searchParams;
  const period: DashboardPeriod = params.period === "week" || params.period === "quarter" ? params.period : "month";
  const extent = await dataExtent(user.id);
  if (!extent.count || !extent.lastDate || !extent.firstDate) return <EmptyDashboard />;

  // Anchor on the latest transaction, not today: an export from last month should still fill the views.
  const anchor = extent.lastDate;
  const { current, previous } = periodRanges(period, anchor);
  const months = lastMonths(anchor, 6);
  const weeks = lastWeeks(anchor, 12);
  const monthEnd = periodRanges("month", anchor).current.end;

  const [now, before, monthly, weekly, categories, recent, overview] = await Promise.all([
    totals(user.id, current),
    totals(user.id, previous),
    cashFlow(user.id, "month", { start: months[0], end: monthEnd }),
    cashFlow(user.id, "week", { start: weeks[0], end: addDays(weeks.at(-1)!, 6) }),
    spendingByCategory(user.id, current),
    recentTransactions(user.id),
    categoryOverview(user.id),
  ]);
  // Budgets the user asked to be warned about, at or past 90% in the latest month.
  const warnings = overview.rows.filter((r) => r.alertAt90 && r.status?.nearLimit);

  const compare = { week: "vs last week", month: "vs last month", quarter: "vs last quarter" }[period];
  const net = now.income - now.expenses;
  const previousNet = before.income - before.expenses;
  const rate = now.income > 0 ? (net / now.income) * 100 : null;
  const previousRate = before.income > 0 ? (previousNet / before.income) * 100 : null;

  const kpis: Kpi[] = [
    { label: "Total income", value: formatSen(now.income), icon: TrendingUp, change: percentChange(now.income, before.income), upIsGood: true },
    { label: "Total expenses", value: formatSen(now.expenses), icon: TrendingDown, change: percentChange(now.expenses, before.expenses), upIsGood: false },
    { label: "Net savings", value: formatSen(net), icon: Wallet, change: percentChange(net, previousNet), upIsGood: true },
    {
      label: "Savings rate",
      value: rate === null ? "—" : `${rate.toFixed(1)}%`,
      icon: Percent,
      change: rate !== null && previousRate !== null ? rate - previousRate : null,
      upIsGood: true,
      unit: "pts",
    },
  ];

  const periodName =
    period === "month"
      ? monthYear.format(utc(current.start))
      : period === "quarter"
        ? `Q${Math.floor(utc(current.start).getUTCMonth() / 3) + 1} ${utc(current.start).getUTCFullYear()}`
        : `Week ${isoWeek(current.start)} · ${formatDateRange(current.start, current.end)}`;

  // Top five categories, the rest folded into "Other".
  const spent = categories.reduce((sum, c) => sum + c.spent, 0);
  const top = categories.slice(0, 5).map((c) => ({ name: c.name ?? "Uncategorised", colour: c.colour, spent: c.spent }));
  const rest = categories.slice(5).reduce((sum, c) => sum + c.spent, 0);
  if (rest > 0) top.push({ name: "Other", colour: null, spent: rest });
  const largest = Math.max(1, ...top.map((c) => c.spent));

  const weekTotals = weeks.map((w) => weekly.get(w)?.expenses ?? 0);
  const highest = weekTotals.indexOf(Math.max(...weekTotals));
  const average = weekTotals.reduce((a, b) => a + b, 0) / weeks.length;

  return (
    <>
      <PageHeader
        title="Overview"
        subtitle={`${formatDateRange(extent.firstDate, extent.lastDate)} · ${formatCount(extent.count)} transactions imported`}
        actions={
          <>
            <nav aria-label="Period" className="flex rounded-lg bg-surface p-1">
              {dashboardPeriods.map((p) => (
                <Link
                  key={p.value}
                  href={p.value === "month" ? "/" : `/?period=${p.value}`}
                  aria-current={p.value === period ? "page" : undefined}
                  className={cn(
                    "flex min-h-9 items-center rounded-md px-3 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
                    p.value === period && "bg-card font-bold text-foreground shadow-s",
                  )}
                >
                  {p.label}
                </Link>
              ))}
            </nav>
            <ImportButton />
          </>
        }
      />

      {warnings.length > 0 && (
        <section role="status" className="flex items-start gap-3 rounded-xl border border-warning bg-card p-4 shadow-s">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" strokeWidth={2} aria-hidden />
          <div>
            <p className="font-bold">Budget warning · {monthYear.format(utc(months.at(-1)!))}</p>
            <ul>
              {warnings.map((w) => (
                <li key={w.id}>
                  <Link href={`/categories?edit=${w.id}`} className="underline focus-visible:outline-2 focus-visible:outline-ring">
                    {w.name}
                  </Link>{" "}
                  {w.status!.over
                    ? `is over budget: ${formatSen(-w.status!.leftSen)} over ${formatSen(w.status!.limitSen)}`
                    : `has used ${Math.round(w.status!.percent)}% of ${formatSen(w.status!.limitSen)}`}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section aria-label="Key figures" className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} kpi={k} compare={compare} />
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Card title="Cash flow" subtitle="Income vs expenses per month">
          <Legend items={[{ label: "Income", colour: "var(--chart-income)" }, { label: "Expenses", colour: "var(--chart-expense)" }]} />
          <ColumnChart
            caption="Income and expenses per month"
            series={[
              { key: "income", label: "Income", colour: "var(--chart-income)" },
              { key: "expenses", label: "Expenses", colour: "var(--chart-expense)" },
            ]}
            groups={months.map((m) => ({
              label: monthName.format(utc(m)),
              title: monthYear.format(utc(m)),
              current: m === months.at(-1),
              values: { income: monthly.get(m)?.income ?? 0, expenses: monthly.get(m)?.expenses ?? 0 },
            }))}
          />
        </Card>

        <Card title="Spending by category" subtitle={periodName}>
          {top.length === 0 ? (
            <p className="text-muted-foreground">No spending in this period.</p>
          ) : (
            <div className="flex flex-col gap-4">
              <p>
                <span className="font-mono text-h2 font-bold">{formatSen(spent)}</span>{" "}
                <span className="text-muted-foreground">spent</span>
              </p>
              <ul className="flex flex-col gap-3">
                {top.map((c) => (
                  <li key={c.name} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: c.colour ?? "var(--muted-foreground)" }}
                          aria-hidden
                        />
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatSen(c.spent)}{" "}
                        <span className="text-small text-muted-foreground">{Math.round((c.spent / spent) * 100)}%</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-surface" aria-hidden>
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${(c.spent / largest) * 100}%`, backgroundColor: c.colour ?? "var(--muted-foreground)" }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Card
          title="Recent transactions"
          subtitle="Your latest activity"
          action={
            <Button asChild variant="ghost" className="h-11 text-primary">
              <Link href="/transactions">View all</Link>
            </Button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="text-small uppercase text-muted-foreground">
                <tr className="border-b">
                  <th scope="col" className="py-2 pr-4 font-normal">Date</th>
                  <th scope="col" className="py-2 pr-4 font-normal">Description</th>
                  <th scope="col" className="py-2 pr-4 font-normal">Category</th>
                  <th scope="col" className="py-2 text-right font-normal">Amount</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((t) => (
                  <tr key={t.id} className={cn("border-b last:border-0", t.excluded && "text-muted-foreground")}>
                    <td className="py-3 pr-4 whitespace-nowrap text-muted-foreground">{dayMonth.format(utc(t.date))}</td>
                    <td className="max-w-60 py-3 pr-4">
                      <Link href={`/transactions?tx=${t.id}`} className="block truncate hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                        {t.description}
                      </Link>
                    </td>
                    <td className="py-3 pr-4">
                      <CategoryChip name={t.categoryName} colour={t.categoryColour} />
                    </td>
                    <td className="py-3 text-right font-mono whitespace-nowrap">{formatSen(t.amountSen, { sign: true })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Weekly spending" subtitle={`Last 12 weeks · average ${formatSen(Math.round(average))} / week`}>
          <ColumnChart
            caption="Spending per week, last 12 weeks"
            series={[{ key: "expenses", label: "Spent", colour: "var(--chart-bar)", currentColour: "var(--chart-bar-current)" }]}
            groups={weeks.map((w, i) => ({
              // Label every fourth week and the latest, like the design.
              label: i % 4 === 0 || i === weeks.length - 1 ? `W${isoWeek(w)}` : "",
              title: `Week ${isoWeek(w)} · ${formatDateRange(w, addDays(w, 6))}`,
              current: i === weeks.length - 1,
              values: { expenses: weekTotals[i] },
            }))}
          />
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-surface p-3">
              <dt className="text-small text-muted-foreground">Highest week</dt>
              <dd className="font-mono font-bold">
                {formatSen(weekTotals[highest])} · W{isoWeek(weeks[highest])}
              </dd>
            </div>
            <div className="rounded-lg bg-surface p-3">
              <dt className="text-small text-muted-foreground">Latest week</dt>
              <dd className="font-mono font-bold">
                {formatSen(weekTotals.at(-1)!)} · W{isoWeek(weeks.at(-1)!)}
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </>
  );
}

type Kpi = {
  label: string;
  value: string;
  icon: typeof TrendingUp;
  change: number | null;
  upIsGood: boolean;
  unit?: "pts";
};

function KpiCard({ kpi, compare }: { kpi: Kpi; compare: string }) {
  const { change } = kpi;
  const up = change !== null && change > 0;
  const flat = change === null || Math.abs(change) < 0.05;
  const good = flat ? null : up === kpi.upIsGood;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-s">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">{kpi.label}</p>
        <span className="flex size-9 items-center justify-center rounded-md bg-surface">
          <kpi.icon className="size-5" strokeWidth={1.5} aria-hidden />
        </span>
      </div>
      <p className="font-mono text-h2 font-bold">{kpi.value}</p>
      <p className="flex items-center gap-2 text-small text-muted-foreground">
        {change === null ? (
          "No earlier data to compare"
        ) : (
          <>
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-bold",
                good === null && "bg-surface text-foreground",
                good === true && "bg-success/15 text-foreground",
                good === false && "bg-destructive/15 text-foreground",
              )}
            >
              {!flat && <Arrow className="size-3.5" strokeWidth={2} aria-hidden />}
              {change > 0 ? "+" : change < 0 ? "−" : ""}
              {Math.abs(change).toFixed(1)}
              {kpi.unit === "pts" ? " pts" : "%"}
              <span className="sr-only">{good === null ? "" : good ? " (better)" : " (worse)"}</span>
            </span>
            {compare}
          </>
        )}
      </p>
    </div>
  );
}

function Card({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-6 shadow-s">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-h3 font-bold">{title}</h2>
          <p className="text-muted-foreground">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Legend({ items }: { items: { label: string; colour: string }[] }) {
  return (
    <ul className="flex gap-4 text-small text-muted-foreground">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ backgroundColor: i.colour }} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

function EmptyDashboard() {
  const steps = [
    { title: "1. Export", text: "Save your history from your tracking app" },
    { title: "2. Match columns", text: "Tell us which column is date, amount and category" },
    { title: "3. See your trends", text: "Your dashboard fills in right away" },
  ];
  return (
    <>
      <PageHeader
        title="Overview"
        subtitle="No data yet · import your first file to get started"
        actions={<ImportButton />}
      />
      <section className="flex flex-col items-center gap-6 rounded-xl border bg-card px-8 py-16 text-center shadow-s">
        <span className="flex size-16 items-center justify-center rounded-full bg-surface">
          <Upload className="size-7" strokeWidth={1.5} aria-hidden />
        </span>
        <div className="max-w-130">
          <h2 className="text-h2 font-bold">Import your first file</h2>
          <p className="text-muted-foreground">
            Export your transactions from your tracking app as CSV or Excel. Pocketbook turns them into weekly and
            monthly views of your income, spending and savings.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <ImportButton />
          <Button asChild variant="outline" className="h-11">
            <a href="/sample-transactions.csv" download>
              Download sample CSV
            </a>
          </Button>
        </div>
        <ol className="grid max-w-162 gap-6 text-left sm:grid-cols-3">
          {steps.map((s) => (
            <li key={s.title}>
              <p className="font-bold">{s.title}</p>
              <p className="text-small text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
