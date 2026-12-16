"use server";

import { z } from "zod";
import { requireUser } from "@/lib/session";
import { deleteAllData, saveImportRules } from "@/db/queries/settings";

// Server Actions are public endpoints: check the session and validate every input here.

export type ActionResult = { ok: true } | { ok: false; error: string };

const rulesSchema = z.object({ autoCategorise: z.boolean(), ignoreTransfers: z.boolean() });

export async function updateImportRules(input: z.input<typeof rulesSchema>): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = rulesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the settings and try again." };
  await saveImportRules(user.id, parsed.data);
  return { ok: true };
}

export async function removeAllData(confirmation: string): Promise<ActionResult> {
  const user = await requireUser();
  // The browser asks the user to type DELETE; check it here too so a stray call can't wipe data.
  if (confirmation !== "DELETE") return { ok: false, error: "Type DELETE to confirm." };
  await deleteAllData(user.id);
  return { ok: true };
}
