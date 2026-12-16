"use server";

import { z } from "zod";
import { requireUser } from "@/lib/session";
import { importRowSchema } from "@/lib/import/rows";
import { countExistingKeys, saveImportBatch } from "@/db/queries/imports";

// Server Actions are public endpoints: check the session and validate every input here.

const keysSchema = z.array(z.string().max(700)).max(100_000);

export async function countDuplicates(keys: string[]) {
  const user = await requireUser();
  return countExistingKeys(user.id, keysSchema.parse(keys));
}

const batchSchema = z.object({
  importId: z.uuid().nullable(),
  fileName: z.string().trim().min(1).max(255),
  totalRows: z.int().positive().max(1_000_000),
  rows: z.array(importRowSchema).min(1).max(1000),
});

export type ImportBatchResult =
  | { ok: true; importId: string; inserted: number; duplicates: number; autoCategorised: number }
  | { ok: false; error: string };

export async function importBatch(input: z.input<typeof batchSchema>): Promise<ImportBatchResult> {
  const user = await requireUser();
  const parsed = batchSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Some rows in this file are not valid. Check the column matching and try again." };
  }
  try {
    return { ok: true, ...(await saveImportBatch(user.id, parsed.data)) };
  } catch (error) {
    console.error("importBatch failed", error);
    return { ok: false, error: "We couldn't save this batch. Nothing from it was saved. Try again." };
  }
}
