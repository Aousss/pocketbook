// Transactions page filters, kept in the URL so views can be shared and survive refresh.

export const pageSize = 10;

export const periods = [
  { value: "all", label: "All time" },
  { value: "this-month", label: "This month" },
  { value: "3m", label: "Last 3 months" },
  { value: "6m", label: "Last 6 months" },
  { value: "this-year", label: "This year" },
] as const;

export type Period = (typeof periods)[number]["value"];

export type TransactionFilters = {
  q: string;
  categoryId: string | null; // a category id, "none" for uncategorised, or null for all
  account: string | null;
  type: "income" | "expense" | null;
  period: Period;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads filters from URL search params. Anything invalid falls back to "all". */
export function parseFilters(params: Params): TransactionFilters {
  const category = one(params.category);
  const type = one(params.type);
  const period = one(params.period);
  const page = Number.parseInt(one(params.page), 10);
  return {
    q: one(params.q).slice(0, 100),
    categoryId: category === "none" || uuid.test(category) ? category : null,
    account: one(params.account).slice(0, 100) || null,
    type: type === "income" || type === "expense" ? type : null,
    period: periods.some((p) => p.value === period) ? (period as Period) : "all",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

/** Builds a /transactions URL from filters, leaving out defaults. */
export function filtersToHref(filters: Partial<TransactionFilters>, extra: Record<string, string> = {}) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.categoryId) params.set("category", filters.categoryId);
  if (filters.account) params.set("account", filters.account);
  if (filters.type) params.set("type", filters.type);
  if (filters.period && filters.period !== "all") params.set("period", filters.period);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  const query = params.toString();
  return query ? `/transactions?${query}` : "/transactions";
}

/** First day ("YYYY-MM-DD") a period covers, counted in whole months from `today`. */
export function periodStart(period: Period, today: Date): string | null {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  const monthsBack = { "this-month": 0, "3m": 2, "6m": 5 } as Record<string, number>;
  if (period === "this-year") return `${y}-01-01`;
  if (period in monthsBack) return new Date(Date.UTC(y, m - monthsBack[period], 1)).toISOString().slice(0, 10);
  return null;
}

/** Escapes % and _ so a search for "50%" matches literally in ILIKE. */
export const escapeLike = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);
