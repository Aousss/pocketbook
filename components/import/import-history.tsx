import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { requireUser } from "@/lib/session";
import { listImports } from "@/db/queries/imports";
import { formatCount, formatDate } from "@/lib/format";

export async function ImportHistory() {
  const user = await requireUser();
  const history = await listImports(user.id);

  if (history.length === 0) {
    return <p className="text-muted-foreground">Your imported files will appear here.</p>;
  }
  return (
    <ul className="flex flex-col gap-1">
      {history.map((item) => (
        <li key={item.id}>
          <Link
            href={`/import/${item.id}`}
            className="flex items-start gap-3 rounded-md p-2 hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring"
          >
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" strokeWidth={1.5} aria-hidden />
            <span className="min-w-0">
              <span className="block truncate font-bold">{item.fileName}</span>
              <span className="block text-small text-muted-foreground">
                {formatDate(item.importedAt)} · {formatCount(item.rowCount)} rows
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ImportHistorySkeleton() {
  return <div className="h-40 animate-pulse rounded-md bg-surface" aria-hidden />;
}
