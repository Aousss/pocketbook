import { Suspense } from "react";
import type { Metadata } from "next";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { ThemeSetting } from "@/components/theme-setting";
import { ImportRules } from "@/components/settings/import-rules";
import { DeleteAllData } from "@/components/settings/delete-all-data";
import { requireUser } from "@/lib/session";
import { dataSummary, getImportRules } from "@/db/queries/settings";
import { formatCount, formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Settings" };

// shortcut: currency, week start, date format and duplicate handling are fixed (RM, Monday, "15 Dec 2026",
// skip); make them choosable when someone needs another value, by passing settings into lib/format.
const fixed = [
  { label: "Currency", hint: "Used for every amount on your dashboard", value: "Malaysian ringgit (RM)" },
  { label: "Week starts on", hint: "Decides how weekly totals are grouped", value: "Monday" },
  { label: "Date format", hint: "How dates appear in tables and charts", value: formatDate("2026-12-15") },
];

function Row({ label, hint, value }: { label: string; hint: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t py-4">
      <div>
        <p className="font-bold">{label}</p>
        <p className="text-muted-foreground">{hint}</p>
      </div>
      <p className="shrink-0 text-right">{value}</p>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" subtitle="Preferences for how your data is shown and imported" />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,744px)_360px]">
        <section aria-labelledby="general-title" className="rounded-xl border bg-card px-6 pt-6 pb-2 shadow-s">
          <h2 id="general-title" className="mb-4 text-h3 font-bold">General</h2>
          {fixed.map((r) => (
            <Row key={r.label} {...r} />
          ))}
          <div className="border-t py-4">
            <ThemeSetting />
          </div>

          <h2 className="mt-6 mb-4 text-h3 font-bold">Import rules</h2>
          <Row
            label="Duplicate rows"
            hint="Rows matching an earlier import by date, amount and description"
            value="Skipped"
          />
          <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-surface" aria-hidden />}>
            <ImportRulesLoader />
          </Suspense>
        </section>

        <section aria-labelledby="data-title" className="flex flex-col gap-4 rounded-xl border bg-card p-6 shadow-s">
          <h2 id="data-title" className="text-h3 font-bold">Your data</h2>
          <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-surface" aria-hidden />}>
            <YourData />
          </Suspense>
        </section>
      </div>
    </>
  );
}

async function ImportRulesLoader() {
  const user = await requireUser();
  return <ImportRules initial={await getImportRules(user.id)} />;
}

async function YourData() {
  const user = await requireUser();
  const { transactions, imports } = await dataSummary(user.id);
  const empty = transactions === 0;
  return (
    <>
      <p className="text-muted-foreground">
        {formatCount(transactions)} {transactions === 1 ? "transaction" : "transactions"} from {formatCount(imports)}{" "}
        {imports === 1 ? "import" : "imports"}, saved to your account.
      </p>
      {empty ? (
        <Button variant="outline" className="h-11 w-full" disabled>
          <Download className="size-5" strokeWidth={1.5} aria-hidden />
          Export as CSV
        </Button>
      ) : (
        <Button asChild variant="outline" className="h-11 w-full">
          {/* A plain link: the browser downloads the file, no client JavaScript needed. */}
          <a href="/settings/export" download>
            <Download className="size-5" strokeWidth={1.5} aria-hidden />
            Export as CSV
          </a>
        </Button>
      )}
      <div className="flex flex-col gap-2 border-t pt-4">
        <p className="font-bold">Delete all data</p>
        <p className="text-muted-foreground">Removes every imported transaction. This can&apos;t be undone.</p>
        <DeleteAllData disabled={empty} />
      </div>
    </>
  );
}
