import { requireUser } from "@/lib/session";
import { listImports } from "@/db/queries/imports";
import { formatCount, formatDate } from "@/lib/format";

/** Sidebar status box: the latest import, or a prompt before the first one. */
export async function LastImport() {
  const user = await requireUser();
  const [latest] = await listImports(user.id);
  return (
    <>
      <p className="font-bold">{latest ? "Last import" : "No imports yet"}</p>
      <p className="text-small text-muted-foreground">
        {latest
          ? `${formatDate(latest.importedAt)} · ${formatCount(latest.newCount)} transactions from ${latest.fileName}`
          : "Your data shows up here after your first import"}
      </p>
    </>
  );
}
