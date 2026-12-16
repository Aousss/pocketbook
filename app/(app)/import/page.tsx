import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { ImportWizard } from "@/components/import/import-wizard";
import { ImportHistory, ImportHistorySkeleton } from "@/components/import/import-history";

export const metadata: Metadata = { title: "Import data" };

export default function ImportPage() {
  return (
    <>
      <PageHeader
        title="Import data"
        subtitle="Bring in transactions exported from your tracking app"
      />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <ImportWizard />
        <aside aria-label="Import history" className="flex flex-col gap-4 rounded-xl border bg-card p-6 shadow-s">
          <h2 className="text-h3 font-bold">Import history</h2>
          <Suspense fallback={<ImportHistorySkeleton />}>
            <ImportHistory />
          </Suspense>
          <p className="text-small text-muted-foreground">
            Re-importing a file is safe: rows already in Pocketbook are matched by date, amount and
            description and skipped.
          </p>
        </aside>
      </div>
    </>
  );
}
