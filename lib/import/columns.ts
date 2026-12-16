// Which file column holds which field, matched from header names.

export const importFields = [
  { key: "date", label: "Date", required: true },
  { key: "description", label: "Description", required: true },
  { key: "amount", label: "Amount", required: true },
  { key: "category", label: "Category", required: false },
  { key: "type", label: "Income or expense", required: false },
  { key: "account", label: "Account", required: false },
] as const;

export type ImportField = (typeof importFields)[number]["key"];
/** Field → column index in the file, or null when the file has no such column. */
export type ColumnMapping = Record<ImportField, number | null>;

// Most specific names first. Matching is on whole words of the normalised header.
const synonyms: Record<ImportField, string[]> = {
  date: ["date", "transaction date", "txn date", "posting date", "posted", "value date", "time", "day"],
  description: ["description", "desc", "details", "merchant", "payee", "narration", "note", "notes", "memo", "name", "title", "particulars", "reference"],
  amount: ["amount", "amt", "value", "sum", "total", "price"],
  category: ["category", "categories", "cat", "tag", "label"],
  type: ["type", "transaction type", "income or expense", "income/expense", "in/out", "direction", "flow", "kind", "dr/cr"],
  account: ["account", "wallet", "bank", "card", "payment method", "source"],
};

const normalise = (header: string) =>
  header.replace(/^﻿/, "").toLowerCase().replace(/[^a-z0-9/]+/g, " ").trim();

export function autoMatchColumns(headers: string[]): ColumnMapping {
  const names = headers.map(normalise);
  const used = new Set<number>();
  const mapping = {} as ColumnMapping;

  for (const { key } of importFields) mapping[key] = null;

  // Pass 1: exact names. Pass 2: a synonym appears as a whole word ("Txn Amount (RM)").
  for (const exact of [true, false]) {
    for (const { key } of importFields) {
      if (mapping[key] !== null) continue;
      for (const word of synonyms[key]) {
        const index = names.findIndex(
          (name, i) =>
            !used.has(i) &&
            (exact ? name === word : ` ${name} `.includes(` ${word} `)),
        );
        if (index !== -1) {
          mapping[key] = index;
          used.add(index);
          break;
        }
      }
    }
  }
  return mapping;
}

export function missingRequired(mapping: ColumnMapping) {
  return importFields.filter((f) => f.required && mapping[f.key] === null);
}
