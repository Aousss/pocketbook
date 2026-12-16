"use client";

import { useState, useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import { updateImportRules } from "@/app/(app)/settings/actions";
import type { ImportRules as Rules } from "@/db/queries/settings";

const rows = [
  { key: "autoCategorise", label: "Auto-categorise new rows", hint: "Use your past categories when a row has none" },
  { key: "ignoreTransfers", label: "Ignore transfers between accounts", hint: "Moving money between your own accounts is not income or spending" },
] as const;

/** Each switch saves as soon as it changes, and flips back if the save fails. */
export function ImportRules({ initial }: { initial: Rules }) {
  const [rules, setRules] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change(key: keyof Rules, value: boolean) {
    const previous = rules;
    const next = { ...rules, [key]: value };
    setRules(next);
    setError(null);
    startTransition(async () => {
      const result = await updateImportRules(next).catch(() => ({
        ok: false as const,
        error: "We couldn't reach the server. Check your connection.",
      }));
      if (!result.ok) {
        setRules(previous);
        setError(result.error);
      }
    });
  }

  return (
    <>
      {rows.map((r) => (
        <div key={r.key} className="flex items-center justify-between gap-4 border-t py-4">
          <div>
            <label htmlFor={r.key} className="font-bold">{r.label}</label>
            <p id={`${r.key}-hint`} className="text-muted-foreground">{r.hint}</p>
          </div>
          <Switch
            id={r.key}
            aria-describedby={`${r.key}-hint`}
            checked={rules[r.key]}
            disabled={pending}
            onCheckedChange={(value) => change(r.key, value)}
          />
        </div>
      ))}
      {error && (
        <p role="alert" className="rounded-md border border-destructive p-3 text-destructive">
          {error}
        </p>
      )}
    </>
  );
}
