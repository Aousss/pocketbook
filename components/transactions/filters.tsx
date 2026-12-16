"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Calendar, Search, Shapes, Wallet } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { filtersToHref, periods, type TransactionFilters } from "@/lib/transactions/filters";

type Category = { id: string; name: string };

/** Navigates to the same page with some filters changed, back to page 1. */
function useFilterNavigation(filters: TransactionFilters) {
  const router = useRouter();
  return (changes: Partial<TransactionFilters>) =>
    router.replace(filtersToHref({ ...filters, ...changes, page: 1 }), { scroll: false });
}

export function PeriodFilter({ filters }: { filters: TransactionFilters }) {
  const navigate = useFilterNavigation(filters);
  return (
    <Select value={filters.period} onValueChange={(period) => navigate({ period: period as TransactionFilters["period"] })}>
      <SelectTrigger aria-label="Period" className="h-11 min-w-44">
        <Calendar className="size-5" strokeWidth={1.5} aria-hidden />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {periods.map((p) => (
          <SelectItem key={p.value} value={p.value}>
            {p.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function TransactionFilterBar({
  filters,
  categories,
  accounts,
}: {
  filters: TransactionFilters;
  categories: Category[];
  accounts: string[];
}) {
  const navigate = useFilterNavigation(filters);
  const [search, setSearch] = useState(filters.q);

  // Search as you type, after a short pause.
  useEffect(() => {
    if (search.trim() === filters.q) return;
    const timer = setTimeout(() => navigate({ q: search.trim() }), 300);
    return () => clearTimeout(timer);
  }, [search, filters.q, navigate]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-60 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        <Input
          type="search"
          aria-label="Search transactions"
          placeholder="Search transactions"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-11 pl-10"
        />
      </div>

      <Select
        value={filters.categoryId ?? "all"}
        onValueChange={(v) => navigate({ categoryId: v === "all" ? null : v })}
      >
        <SelectTrigger aria-label="Category" className="h-11 min-w-44">
          <Shapes className="size-5" strokeWidth={1.5} aria-hidden />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All categories</SelectItem>
          <SelectItem value="none">Uncategorised</SelectItem>
          {categories.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={filters.account ?? "all"}
        onValueChange={(v) => navigate({ account: v === "all" ? null : v })}
      >
        <SelectTrigger aria-label="Account" className="h-11 min-w-40">
          <Wallet className="size-5" strokeWidth={1.5} aria-hidden />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All accounts</SelectItem>
          {accounts.map((a) => (
            <SelectItem key={a} value={a}>
              {a}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={filters.type ?? "all"}
        onValueChange={(v) => navigate({ type: v === "all" ? null : (v as "income" | "expense") })}
      >
        <SelectTrigger aria-label="Income or expense" className="h-11 min-w-48">
          <ArrowLeftRight className="size-5" strokeWidth={1.5} aria-hidden />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Income &amp; expenses</SelectItem>
          <SelectItem value="income">Income only</SelectItem>
          <SelectItem value="expense">Expenses only</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
