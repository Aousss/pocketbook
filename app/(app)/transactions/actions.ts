"use server";

import { z } from "zod";
import { requireUser } from "@/lib/session";
import {
  categoryBelongsToUser,
  deleteTransaction,
  updateTransaction,
} from "@/db/queries/transactions";

// Server Actions are public endpoints: check the session and validate every input here.

const updateSchema = z.object({
  id: z.uuid(),
  categoryId: z.uuid().nullable(),
  account: z.string().trim().max(100).transform((v) => v || null),
  date: z.iso.date(),
  note: z.string().trim().max(1000).transform((v) => v || null),
  excluded: z.boolean(),
});

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function saveTransaction(input: z.input<typeof updateSchema>): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the fields and try again." };
  const { id, ...changes } = parsed.data;
  if (changes.categoryId && !(await categoryBelongsToUser(user.id, changes.categoryId))) {
    return { ok: false, error: "That category no longer exists." };
  }
  const ok = await updateTransaction(user.id, id, changes);
  return ok ? { ok: true } : { ok: false, error: "This transaction no longer exists." };
}

export async function removeTransaction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { ok: false, error: "This transaction no longer exists." };
  const ok = await deleteTransaction(user.id, parsed.data);
  return ok ? { ok: true } : { ok: false, error: "This transaction no longer exists." };
}
