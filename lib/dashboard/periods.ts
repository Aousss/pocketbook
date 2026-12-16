// Date maths for the dashboard. Dates are "YYYY-MM-DD" strings handled in UTC.
// Weeks start on Monday and are numbered ISO-style (W50).

export type DashboardPeriod = "week" | "month" | "quarter";
export const dashboardPeriods: { value: DashboardPeriod; label: string }[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
];

export type Range = { start: string; end: string };

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => toIso(new Date(Date.UTC(y, m, d)));

export function addDays(iso: string, days: number) {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

/** Monday of the week containing `iso`. */
export function weekStart(iso: string) {
  const day = toDate(iso).getUTCDay(); // 0 = Sunday
  return addDays(iso, -((day + 6) % 7));
}

/** ISO 8601 week number (1–53) of the week containing `iso`. */
export function isoWeek(iso: string) {
  const thursday = addDays(weekStart(iso), 3); // the ISO week belongs to its Thursday's year
  const yearStart = Date.UTC(toDate(thursday).getUTCFullYear(), 0, 1);
  return Math.floor((toDate(thursday).getTime() - yearStart) / 86_400_000 / 7) + 1;
}

/** The period containing `anchor`, and the one before it. */
export function periodRanges(period: DashboardPeriod, anchor: string): { current: Range; previous: Range } {
  const d = toDate(anchor);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (period === "week") {
    const start = weekStart(anchor);
    return {
      current: { start, end: addDays(start, 6) },
      previous: { start: addDays(start, -7), end: addDays(start, -1) },
    };
  }
  const months = period === "month" ? 1 : 3;
  const first = period === "month" ? m : m - (m % 3);
  return {
    current: { start: utc(y, first, 1), end: utc(y, first + months, 0) },
    previous: { start: utc(y, first - months, 1), end: utc(y, first, 0) },
  };
}

/** First days of the `count` months ending with the month of `anchor`, oldest first. */
export function lastMonths(anchor: string, count: number) {
  const d = toDate(anchor);
  return Array.from({ length: count }, (_, i) =>
    utc(d.getUTCFullYear(), d.getUTCMonth() - (count - 1 - i), 1),
  );
}

/** Mondays of the `count` weeks ending with the week of `anchor`, oldest first. */
export function lastWeeks(anchor: string, count: number) {
  const end = weekStart(anchor);
  return Array.from({ length: count }, (_, i) => addDays(end, -7 * (count - 1 - i)));
}

/** Percentage change, or null when there is nothing to compare with. */
export function percentChange(current: number, previous: number) {
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

/** A round axis maximum at or above `value`, and evenly spaced ticks from 0. */
export function niceTicks(value: number, count = 4) {
  if (value <= 0) return { max: count, ticks: Array.from({ length: count + 1 }, (_, i) => i) };
  const rough = value / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * magnitude).find((s) => s >= rough)!;
  const max = step * count;
  return { max, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}
