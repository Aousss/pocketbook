"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { removeTransaction, saveTransaction } from "@/app/(app)/transactions/actions";
import { formatDate, formatSen } from "@/lib/format";
import { cn } from "@/lib/utils";

export type TransactionDetails = {
  id: string;
  date: string;
  description: string;
  amountSen: number;
  type: "income" | "expense";
  categoryId: string | null;
  account: string | null;
  note: string | null;
  excluded: boolean;
  sourceRow: number | null;
  fileName: string | null;
  importedAt: Date | null;
};

export function TransactionSheet({
  transaction: t,
  categories,
  accounts,
  closeHref,
}: {
  transaction: TransactionDetails;
  categories: { id: string; name: string }[];
  accounts: string[];
  closeHref: string;
}) {
  const router = useRouter();
  const [categoryId, setCategoryId] = useState(t.categoryId ?? "none");
  const [account, setAccount] = useState(t.account ?? "");
  const [date, setDate] = useState(t.date);
  const [note, setNote] = useState(t.note ?? "");
  const [excluded, setExcluded] = useState(t.excluded);
  const [pending, setPending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    router.refresh(); // update the table and totals
  }

  const save = () =>
    run(() =>
      saveTransaction({
        id: t.id,
        categoryId: categoryId === "none" ? null : categoryId,
        account,
        date,
        note,
        excluded,
      }),
    );

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-110">
        <SheetHeader className="border-b p-6">
          <SheetTitle className="text-h3 font-bold">Transaction details</SheetTitle>
          <SheetDescription className="sr-only">View and edit this transaction</SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-6">
          <div>
            <p
              className={cn(
                "font-mono text-h1 font-bold",
                t.type === "income" ? "text-success" : "text-destructive",
              )}
            >
              {formatSen(t.amountSen, { sign: true })}
            </p>
            <p className="text-body-lg font-bold">{t.description}</p>
            <p className="text-muted-foreground">
              {t.type === "income" ? "Income" : "Expense"} · {formatDate(t.date)}
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="tx-category">Category</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger id="tx-category" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Uncategorised</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="tx-account">Account</Label>
              <Input
                id="tx-account"
                list="tx-accounts"
                value={account}
                maxLength={100}
                onChange={(e) => setAccount(e.target.value)}
                className="h-11"
              />
              <datalist id="tx-accounts">
                {accounts.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="tx-date">Date</Label>
              <Input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-11"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="tx-note">Note</Label>
              <Textarea
                id="tx-note"
                value={note}
                maxLength={1000}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="tx-excluded">Leave out of reports</Label>
                <p id="tx-excluded-hint" className="text-small text-muted-foreground">
                  For refunds or one-off transfers
                </p>
              </div>
              <Switch
                id="tx-excluded"
                aria-describedby="tx-excluded-hint"
                checked={excluded}
                onCheckedChange={setExcluded}
              />
            </div>
          </div>

          <p className="text-small text-muted-foreground">
            {t.fileName && t.importedAt
              ? `Imported from ${t.fileName} on ${formatDate(t.importedAt)}${t.sourceRow ? ` (row ${t.sourceRow})` : ""}`
              : "Added manually"}
          </p>

          {error && (
            <p role="alert" className="rounded-md border border-destructive p-3 text-destructive">
              {error}
            </p>
          )}
        </div>

        <SheetFooter className="flex-row items-center border-t p-6">
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "ghost"}
            className={cn("mr-auto h-11", !confirmDelete && "text-destructive")}
            disabled={pending}
            onClick={() => (confirmDelete ? run(() => removeTransaction(t.id)) : setConfirmDelete(true))}
          >
            {confirmDelete ? "Confirm delete" : "Delete"}
          </Button>
          <Button type="button" variant="outline" className="h-11" disabled={pending} onClick={close}>
            Cancel
          </Button>
          <Button type="button" className="h-11" disabled={pending || !date} onClick={save}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
