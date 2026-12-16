// Parsers for single cells from a tracker export. Pure functions: shared by browser and tests.

/** "−RM 1,234.50", "(12.00)", "12.00-", "RM -5" → signed sen. Null when not a number. */
export function parseAmountToSen(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s
    .replace(/[−–]/g, "-") // Unicode minus and en dash
    .replace(/\b(MYR|RM)\b/gi, "")
    .replace(/[\s,]/g, "");
  if (s.endsWith("-")) {
    negative = !negative;
    s = s.slice(0, -1);
  }
  if (s.startsWith("-")) {
    negative = !negative;
    s = s.slice(1);
  } else if (s.startsWith("+")) {
    s = s.slice(1);
  }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const sen = Math.round(Number(s) * 100);
  if (!Number.isSafeInteger(sen)) return null;
  return negative && sen !== 0 ? -sen : sen;
}

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function isoDate(y: number, m: number, d: number): string | null {
  if (y < 1900 || y > 2100) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null; // e.g. 31 Feb
  }
  return date.toISOString().slice(0, 10);
}

const fullYear = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));
const monthIndex = (name: string) => months.indexOf(name.slice(0, 3).toLowerCase()) + 1;

const numericDate = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/;

/**
 * True when a column of numeric dates is day-first (15/12/2026).
 * Day-first is the Malaysian default; a value like 12/15/2026 proves month-first.
 */
export function detectDayFirst(values: string[]): boolean {
  for (const value of values) {
    const m = numericDate.exec(value.trim());
    if (!m) continue;
    if (Number(m[1]) > 12) return true;
    if (Number(m[2]) > 12) return false;
  }
  return true;
}

/** Parses common export date formats into "YYYY-MM-DD". Null when unreadable. */
export function parseDate(raw: string, dayFirst = true): string | null {
  const s = raw.trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s); // 2026-12-15, 2026/12/15 10:30
  if (m) return isoDate(Number(m[1]), Number(m[2]), Number(m[3]));

  m = numericDate.exec(s); // 15/12/2026, 15-12-26
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    return dayFirst ? isoDate(fullYear(m[3]), b, a) : isoDate(fullYear(m[3]), a, b);
  }

  m = /^(\d{1,2})[\s-]+([a-z]{3,})\.?[\s,-]+(\d{4}|\d{2})\b/i.exec(s); // 15 Dec 2026, 15-Dec-26
  if (m && monthIndex(m[2])) return isoDate(fullYear(m[3]), monthIndex(m[2]), Number(m[1]));

  m = /^([a-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})\b/i.exec(s); // Dec 15, 2026
  if (m && monthIndex(m[1])) return isoDate(Number(m[3]), monthIndex(m[1]), Number(m[2]));

  return null;
}

/** Reads an "income or expense" cell. Null when the value says neither. */
export function parseType(raw: string): "income" | "expense" | null {
  const s = raw.trim().toLowerCase();
  if (/^(income|credit|cr|in|deposit|received|incoming|\+)$/.test(s) || /\b(income|credit|deposit)\b/.test(s)) {
    return "income";
  }
  if (/^(expense|expenses|debit|dr|out|withdrawal|spent|payment|outgoing|-)$/.test(s) || /\b(expense|debit|withdraw|payment)/.test(s)) {
    return "expense";
  }
  return null;
}
