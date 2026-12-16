"use server";

import { z } from "zod";
import { requireUser } from "@/lib/session";
import { deleteCategory, updateCategory } from "@/db/queries/categories";

// Server Actions are public endpoints: check the session and validate every input here.

const categorySchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(100),
  colour: z.string().regex(/^#[0-9a-f]{6}$/i),
  budgetSen: z.int().min(0).max(100_000_000_00).nullable(), // up to RM 100 million
  rollover: z.boolean(),
  alertAt90: z.boolean(),
});

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function saveCategory(input: z.input<typeof categorySchema>): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the fields and try again." };
  const { id, ...changes } = parsed.data;
  const result = await updateCategory(user.id, id, changes);
  if (result === "duplicate") return { ok: false, error: `You already have a category called “${changes.name}”.` };
  if (result === "missing") return { ok: false, error: "This category no longer exists." };
  return { ok: true };
}

export async function removeCategory(id: string): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success || !(await deleteCategory(user.id, parsed.data))) {
    return { ok: false, error: "This category no longer exists." };
  }
  return { ok: true };
}
