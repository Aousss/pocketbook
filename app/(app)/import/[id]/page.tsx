import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/session";
import { getImport } from "@/db/queries/imports";
import { formatCount, formatDateRange } from "@/lib/format";

export const metadata: Metadata = { title: "Import complete" };

export default function ImportResultPage({ params }: PageProps<"/import/[id]">) {
  return (
    <>
      <PageHeader title="Import complete" subtitle="Your new transactions are in your dashboard" />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-card" aria-hidden />}>
        <ImportResult params={params} />
      </Suspense>
    </>
  );
}

async function ImportResult({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (!z.uuid().safeParse(id).success) notFound();
  const item = await getImport(user.id, id);
  if (!item) notFound();

  const stats = [
    { value: item.newCount, label: "New transactions" },
    { value: item.duplicateCount, label: "Duplicates skipped" },
    { value: item.autoCategorisedCount, label: "Categorised for you" },
  ];

  return (
    <section className="flex flex-col items-center gap-6 rounded-xl border bg-card p-12 text-center shadow-s">
      <span className="flex size-16 items-center justify-center rounded-full bg-success/10 text-success">
        <CheckCircle2 className="size-8" strokeWidth={1.5} aria-hidden />
      </span>
      <div>
        <h2 className="text-h2 font-bold">
          {formatCount(item.newCount)} {item.newCount === 1 ? "transaction" : "transactions"} imported
        </h2>
        <p className="text-muted-foreground">
          From {item.fileName}
          {item.firstDate && item.lastDate && ` · ${formatDateRange(item.firstDate, item.lastDate)}`}
        </p>
      </div>
      <dl className="grid w-full max-w-158 grid-cols-3 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg bg-surface p-4">
            <dd className="font-mono text-h2 font-bold">{formatCount(s.value)}</dd>
            <dt className="text-muted-foreground">{s.label}</dt>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild className="h-11">
          <Link href="/">Go to dashboard</Link>
        </Button>
        {item.autoCategorisedCount > 0 && (
          <Button asChild variant="outline" className="h-11">
            <Link href="/transactions">Review the {formatCount(item.autoCategorisedCount)} categorised</Link>
          </Button>
        )}
        <Button asChild variant="outline" className="h-11">
          <Link href="/import">Import another file</Link>
        </Button>
      </div>
    </section>
  );
}
