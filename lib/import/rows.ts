import { z } from "zod";
import type { ColumnMapping } from "./columns";
import { detectDayFirst, parseAmountToSen, parseDate, parseType } from "./values";

/** One transaction ready to send to the server. Validated again there. */
export const importRowSchema = z
  .object({
    date: z.iso.date(),
    description: z.string().trim().min(1).max(500),
    amountSen: z.int(),
    type: z.enum(["income", "expense"]),
    category: z.string().trim().min(1).max(100).nullable(),
    account: z.string().trim().min(1).max(100).nullable(),
    isTransfer: z.boolean(),
    sourceRow: z.int().positive(),
    occurrence: z.int().positive(), // 2 = second identical row in the same file
    externalId: z.string().trim().min(1).max(200).nullable(), // the tracker app's own row id
  })
  .refine((r) => r.amountSen === 0 || (r.type === "income") === r.amountSen > 0, {
    message: "Amount sign must match income or expense",
  });

export type ImportRow = z.infer<typeof importRowSchema>;

/**
 * Duplicate-detection key. With the tracker app's row id, that id alone.
 * Otherwise: same date, amount and description as an earlier import.
 * `occurrence` keeps two genuine identical rows in one file (two coffees, same day) apart,
 * while re-importing the same file still produces the same keys and is skipped.
 */
export function rowKey(
  r: Pick<ImportRow, "date" | "amountSen" | "description" | "occurrence"> & { externalId?: string | null },
) {
  if (r.externalId) return `id|${r.externalId}`;
  const description = r.description.trim().toLowerCase().replace(/\s+/g, " ");
  return `${r.date}|${r.amountSen}|${description}|${r.occurrence}`;
}

export type SkippedRow = { sourceRow: number; reason: string };

/** Turns raw file rows (header excluded) into import rows using the column mapping. */
export function mapRows(
  data: string[][],
  mapping: ColumnMapping,
): { rows: ImportRow[]; skipped: SkippedRow[] } {
  const cell = (row: string[], index: number | null) =>
    index === null ? "" : String(row[index] ?? "").trim();
  const dayFirst = detectDayFirst(data.map((row) => cell(row, mapping.date)));
  const seen = new Map<string, number>();
  const rows: ImportRow[] = [];
  const skipped: SkippedRow[] = [];

  data.forEach((row, i) => {
    const sourceRow = i + 2; // spreadsheet row number: 1-based, after the header
    if (row.every((value) => String(value ?? "").trim() === "")) return;

    const date = parseDate(cell(row, mapping.date), dayFirst);
    const amount = parseAmountToSen(cell(row, mapping.amount));
    const category = cell(row, mapping.category).slice(0, 100) || null;
    // Many trackers leave the note empty: fall back so the row isn't lost.
    const description = (
      cell(row, mapping.description) ||
      cell(row, mapping.subcategory ?? null) ||
      category ||
      ""
    ).slice(0, 500);
    if (!date) return skipped.push({ sourceRow, reason: "date not readable" });
    if (amount === null) return skipped.push({ sourceRow, reason: "amount not readable" });
    if (!description) return skipped.push({ sourceRow, reason: "no description" });

    const typeCell = cell(row, mapping.type);
    // A type column wins; otherwise the amount's sign decides (negative = expense).
    const type = parseType(typeCell) ?? (amount < 0 ? "expense" : "income");
    const amountSen = type === "income" ? Math.abs(amount) : -Math.abs(amount);

    const base = rowKey({ date, amountSen, description, occurrence: 0 });
    const occurrence = (seen.get(base) ?? 0) + 1;
    seen.set(base, occurrence);

    rows.push({
      date,
      description,
      amountSen,
      type,
      category,
      account: cell(row, mapping.account).slice(0, 100) || null,
      isTransfer: /transfer/i.test(`${typeCell} ${category ?? ""}`),
      sourceRow,
      occurrence,
      externalId: cell(row, mapping.id).slice(0, 200) || null,
    });
  });

  return { rows, skipped };
}
