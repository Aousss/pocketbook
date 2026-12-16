"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { removeCategory, saveCategory } from "@/app/(app)/categories/actions";
import { categoryColours } from "@/lib/categories/budget";
import { parseAmountToSen } from "@/lib/import/values";
import { formatSen } from "@/lib/format";
import { cn } from "@/lib/utils";

export type EditableCategory = {
  id: string;
  name: string;
  colour: string;
  budgetSen: number | null;
  rollover: boolean;
  alertAt90: boolean;
  averageSen: number; // 6-month average spending
};

export function EditCategoryDialog({ category: c, closeHref }: { category: EditableCategory; closeHref: string }) {
  const router = useRouter();
  const [name, setName] = useState(c.name);
  const [colour, setColour] = useState(c.colour.toLowerCase());
  const [budget, setBudget] = useState(c.budgetSen === null ? "" : (c.budgetSen / 100).toFixed(2));
  const [rollover, setRollover] = useState(c.rollover);
  const [alertAt90, setAlertAt90] = useState(c.alertAt90);
  const [pending, setPending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Empty means "no budget". Otherwise it must be a non-negative amount.
  const budgetSen = budget.trim() === "" ? null : parseAmountToSen(budget);
  const budgetInvalid = budget.trim() !== "" && (budgetSen === null || budgetSen < 0);
  const colours = categoryColours.includes(colour) ? categoryColours : [...categoryColours, colour];

  const close = () => router.push(closeHref, { scroll: false });

  async function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setPending(true);
    setError(null);
    const result = await action().catch(() => ({
      ok: false as const,
      error: "We couldn't reach the server. Check your connection.",
    }));
    setPending(false);
    if (!result.ok) return setError(result.error);
    close();
    router.refresh();
  }

  let hint = `Your 6-month average is ${formatSen(Math.round(c.averageSen))}.`;
  if (budgetSen !== null && !budgetInvalid && c.averageSen > 0) {
    const gap = Math.round(c.averageSen - budgetSen);
    hint +=
      gap > 0
        ? ` This budget is ${formatSen(gap)} below what you usually spend.`
        : gap < 0
          ? ` This budget leaves ${formatSen(-gap)} more than you usually spend.`
          : " This budget matches what you usually spend.";
  }

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="gap-0 p-0 sm:max-w-120">
        <DialogHeader className="border-b p-6">
          <DialogTitle className="text-h3 font-bold">Edit category</DialogTitle>
          <DialogDescription className="sr-only">Change the name, colour and budget of {c.name}</DialogDescription>
        </DialogHeader>

        <form
          id="edit-category"
          className="flex flex-col gap-5 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (budgetInvalid) return;
            run(() => saveCategory({ id: c.id, name, colour, budgetSen, rollover, alertAt90 }));
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="cat-name">Name</Label>
            <Input id="cat-name" value={name} maxLength={100} required onChange={(e) => setName(e.target.value)} className="h-11" />
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Colour</legend>
            <div className="flex flex-wrap gap-1">
              {colours.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Colour ${swatch}`}
                  aria-pressed={swatch === colour}
                  onClick={() => setColour(swatch)}
                  className="flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full",
                      swatch === colour && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
                    )}
                    style={{ backgroundColor: swatch }}
                  >
                    {swatch === colour && <Check className="size-4 text-white" strokeWidth={2.5} aria-hidden />}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor="cat-budget">Monthly budget</Label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">RM</span>
              <Input
                id="cat-budget"
                inputMode="decimal"
                placeholder="No budget"
                value={budget}
                aria-invalid={budgetInvalid}
                aria-describedby="cat-budget-hint"
                onChange={(e) => setBudget(e.target.value)}
                className="h-11 pl-11 font-mono"
              />
            </div>
            <p id="cat-budget-hint" className={cn("rounded-md p-3", budgetInvalid ? "border border-destructive text-destructive" : "bg-surface")}>
              {budgetInvalid ? "Enter an amount like 600 or 600.00, or leave it empty for no budget." : hint}
            </p>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="cat-rollover">Carry over unused budget</Label>
              <p id="cat-rollover-hint" className="text-small text-muted-foreground">
                Leftover money adds to next month&apos;s budget
              </p>
            </div>
            <Switch id="cat-rollover" aria-describedby="cat-rollover-hint" checked={rollover} onCheckedChange={setRollover} />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="cat-alert">Warn me at 90%</Label>
              <p id="cat-alert-hint" className="text-small text-muted-foreground">
                Shows a notice on the dashboard when you get close
              </p>
            </div>
            <Switch id="cat-alert" aria-describedby="cat-alert-hint" checked={alertAt90} onCheckedChange={setAlertAt90} />
          </div>

          {error && (
            <p role="alert" className="rounded-md border border-destructive p-3 text-destructive">
              {error}
            </p>
          )}
        </form>

        <DialogFooter className="flex-row items-center border-t bg-surface p-6">
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "ghost"}
            className={cn("mr-auto h-11", !confirmDelete && "text-destructive")}
            disabled={pending}
            onClick={() => (confirmDelete ? run(() => removeCategory(c.id)) : setConfirmDelete(true))}
          >
            {confirmDelete ? "Confirm delete" : "Delete category"}
          </Button>
          <Button type="button" variant="outline" className="h-11" disabled={pending} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form="edit-category" className="h-11" disabled={pending || budgetInvalid || !name.trim()}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
        {confirmDelete && (
          <p role="status" className="px-6 pb-4 text-small text-muted-foreground">
            Its transactions stay and become uncategorised.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
