"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CategoryChip } from "@/components/category-chip";
import { countDuplicates, importBatch, type ImportBatchResult } from "@/app/(app)/import/actions";
import {
  autoMatchColumns,
  importFields,
  missingRequired,
  type ColumnMapping,
} from "@/lib/import/columns";
import { readFile, type FileTable } from "@/lib/import/read-file";
import { mapRows, rowKey } from "@/lib/import/rows";
import { formatCount, formatDate, formatSen } from "@/lib/format";
import { cn } from "@/lib/utils";

const batchSize = 1000; // ~200 KB per request, under the 1 MB Server Action limit

const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function Step({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-6 shadow-s">
      <div>
        <h2 className="text-h3 font-bold">{title}</h2>
        <p className="text-muted-foreground">{subtitle}</p>
      </div>
      {children}
    </section>
  );
}

export function ImportWizard() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState<{ file: File; table: FileTable } | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [duplicates, setDuplicates] = useState<{ keys: string[]; count: number } | null>(null);

  const missing = mapping ? missingRequired(mapping) : [];
  const mapped = useMemo(
    () => (loaded && mapping && missingRequired(mapping).length === 0 ? mapRows(loaded.table.data, mapping) : null),
    [loaded, mapping],
  );
  const keys = useMemo(() => mapped?.rows.map(rowKey) ?? null, [mapped]);

  // Ask the server how many rows were already imported. -1 = the check failed.
  useEffect(() => {
    if (!keys?.length) return;
    let cancelled = false;
    countDuplicates(keys)
      .then((count) => !cancelled && setDuplicates({ keys, count }))
      .catch(() => !cancelled && setDuplicates({ keys, count: -1 }));
    return () => {
      cancelled = true;
    };
  }, [keys]);
  const duplicateCount = duplicates && duplicates.keys === keys ? duplicates.count : null;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setFileError(null);
    setImportError(null);
    setReading(true);
    try {
      const table = await readFile(file);
      setLoaded({ file, table });
      setMapping(autoMatchColumns(table.headers));
    } catch (error) {
      setLoaded(null);
      setMapping(null);
      setFileError(error instanceof Error ? error.message : "We couldn't read this file.");
    } finally {
      setReading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function reset() {
    setLoaded(null);
    setMapping(null);
    setFileError(null);
    setImportError(null);
  }

  async function runImport() {
    if (!loaded || !mapped?.rows.length) return;
    const rows = mapped.rows;
    setImportError(null);
    setProgress({ done: 0, total: rows.length });
    let importId: string | null = null;

    for (let start = 0; start < rows.length; start += batchSize) {
      const result: ImportBatchResult = await importBatch({
        importId,
        fileName: loaded.file.name,
        totalRows: rows.length,
        rows: rows.slice(start, start + batchSize),
      }).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Check your connection." }));

      if (!result.ok) {
        setProgress(null);
        setImportError(
          start === 0
            ? result.error
            : `${result.error} ${formatCount(start)} of ${formatCount(rows.length)} rows were saved. Import the same file again to finish: saved rows will be skipped.`,
        );
        return;
      }
      importId = result.importId;
      setProgress({ done: Math.min(start + batchSize, rows.length), total: rows.length });
    }

    router.push(`/import/${importId}`);
    router.refresh(); // updates "Last import" in the sidebar
  }

  const table = loaded?.table;
  const rowCount = mapped?.rows.length ?? 0;
  const newCount = Math.max(0, rowCount - Math.max(0, duplicateCount ?? 0));

  let reviewSubtitle = "Upload a file to see your transactions here.";
  if (table && missing.length) {
    reviewSubtitle = `Fix the missing column above to preview your ${formatCount(table.data.length)} rows.`;
  } else if (mapped && rowCount === 0) {
    reviewSubtitle = "No rows could be read. Check the column matching above.";
  } else if (mapped) {
    const duplicateText =
      duplicateCount === null
        ? "Checking for duplicates…"
        : duplicateCount === -1
          ? "We couldn't check for duplicates, but they will still be skipped."
          : duplicateCount === 0
            ? "No duplicates of earlier imports."
            : `${formatCount(duplicateCount)} ${duplicateCount === 1 ? "duplicate" : "duplicates"} of earlier imports will be skipped.`;
    reviewSubtitle = `First ${Math.min(4, rowCount)} of ${formatCount(rowCount)} rows. ${duplicateText}`;
  }

  return (
    <div className="flex flex-col gap-6">
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      <Step
        title="1. Upload your export"
        subtitle="Export from your tracking app as CSV or Excel, then drop it here."
      >
        {loaded && table ? (
          <div className="flex items-center gap-3 rounded-lg border p-4">
            <CheckCircle2 className="size-5 shrink-0 text-success" strokeWidth={1.5} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{loaded.file.name}</p>
              <p className="text-small text-muted-foreground">
                {table.sheet && `Sheet “${table.sheet}” · `}
                {formatCount(table.data.length)} rows · {formatBytes(loaded.file.size)} ·{" "}
                {table.headers.length} columns found
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={Boolean(progress)}
              onClick={() => inputRef.current?.click()}
            >
              Replace
            </Button>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFile(e.dataTransfer.files[0]);
            }}
            className={cn(
              "flex flex-col items-center gap-3 rounded-lg border-2 border-dashed p-8 text-center transition-colors",
              dragging && "border-primary bg-primary/5",
            )}
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Upload className="size-5" strokeWidth={1.5} aria-hidden />
            </span>
            <div>
              <p className="font-bold">Drop your CSV or Excel file here</p>
              <p className="text-small text-muted-foreground">.csv or .xlsx · up to 10 MB</p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={reading}
              onClick={() => inputRef.current?.click()}
            >
              {reading ? "Reading file…" : "Browse files"}
            </Button>
          </div>
        )}
        {fileError && (
          <p role="alert" className="rounded-md bg-destructive/10 p-3 text-destructive">
            {fileError}
          </p>
        )}
      </Step>

      {table && mapping && (
        <Step
          title="2. Match your columns"
          subtitle="We matched these automatically. Change any that look wrong."
        >
          {missing.length > 0 && (
            <div role="alert" className="flex gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4">
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" strokeWidth={1.5} aria-hidden />
              <div>
                <p className="font-bold">
                  {missing.length} required {missing.length === 1 ? "column is" : "columns are"} missing
                </p>
                <p className="text-muted-foreground">
                  Every row needs a {missing.map((f) => f.label.toLowerCase()).join(" and ")} to build your
                  charts. Pick the column that holds it, or re-export the file from your tracking app with
                  it included.
                </p>
              </div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {importFields.map(({ key, label, required }) => {
              const isMissing = required && mapping[key] === null;
              return (
                <div key={key} className="flex flex-col gap-2">
                  <Label htmlFor={`map-${key}`}>
                    {label}
                    {!required && <span className="font-normal text-muted-foreground"> (optional)</span>}
                  </Label>
                  <Select
                    value={mapping[key] === null ? "" : String(mapping[key])}
                    onValueChange={(value) =>
                      setMapping({ ...mapping, [key]: value === "none" ? null : Number(value) })
                    }
                    disabled={Boolean(progress)}
                  >
                    <SelectTrigger
                      id={`map-${key}`}
                      aria-invalid={isMissing}
                      aria-describedby={isMissing ? `map-${key}-error` : undefined}
                      className="h-11 w-full"
                    >
                      <SelectValue placeholder={required ? "Choose a column" : "Not in this file"} />
                    </SelectTrigger>
                    <SelectContent>
                      {!required && <SelectItem value="none">Not in this file</SelectItem>}
                      {table.headers.map((header, i) => (
                        <SelectItem key={i} value={String(i)}>
                          Column “{header}”
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isMissing && (
                    <p id={`map-${key}-error`} className="text-small text-destructive">
                      No {label.toLowerCase()} column found
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </Step>
      )}

      {table && (
        <Step title="3. Review and import" subtitle={reviewSubtitle}>
          {mapped && rowCount > 0 && (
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
                  {mapped.rows.slice(0, 4).map((row) => (
                    <tr key={row.sourceRow} className="border-b last:border-0">
                      <td className="py-3 pr-4 whitespace-nowrap">{formatDate(row.date)}</td>
                      <td className="max-w-60 truncate py-3 pr-4">{row.description}</td>
                      <td className="py-3 pr-4"><CategoryChip name={row.category} /></td>
                      <td className="py-3 pr-4 text-muted-foreground">{row.account ?? "—"}</td>
                      <td
                        className={cn(
                          "py-3 text-right font-mono whitespace-nowrap",
                          row.type === "income" ? "text-success" : "text-destructive",
                        )}
                      >
                        {formatSen(row.amountSen, { sign: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {mapped && mapped.skipped.length > 0 && (
            <p className="rounded-md bg-warning/10 p-3">
              {formatCount(mapped.skipped.length)} {mapped.skipped.length === 1 ? "row" : "rows"} can&apos;t
              be read and will be left out (
              {mapped.skipped
                .slice(0, 3)
                .map((s) => `row ${s.sourceRow}: ${s.reason}`)
                .join(", ")}
              {mapped.skipped.length > 3 ? ", …" : ""}).
            </p>
          )}

          {importError && (
            <p role="alert" className="rounded-md bg-destructive/10 p-3 text-destructive">
              {importError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" className="h-11" disabled={Boolean(progress)} onClick={reset}>
              Cancel
            </Button>
            <Button
              type="button"
              className="h-11"
              disabled={!mapped || rowCount === 0 || newCount === 0 || Boolean(progress)}
              onClick={runImport}
            >
              <Upload className="size-5" strokeWidth={1.5} aria-hidden />
              {progress
                ? `Importing… ${formatCount(progress.done)} of ${formatCount(progress.total)}`
                : `Import ${formatCount(newCount)} ${newCount === 1 ? "transaction" : "transactions"}`}
            </Button>
          </div>
        </Step>
      )}
    </div>
  );
}
