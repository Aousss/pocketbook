const number = new Intl.NumberFormat("en-MY", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 18640 → "RM 186.40". With sign: "+RM 6,800.00" / "−RM 186.40" (Unicode minus). */
export function formatSen(sen: number, { sign = false } = {}) {
  const text = `RM ${number.format(Math.abs(sen) / 100)}`;
  if (sen < 0) return `−${text}`;
  return sign && sen > 0 ? `+${text}` : text;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const toDate = (value: string | Date) =>
  typeof value === "string" ? new Date(`${value.slice(0, 10)}T00:00:00Z`) : value;

/** "2026-12-15" → "15 Dec 2026" */
export const formatDate = (value: string | Date) => dateFormat.format(toDate(value));

/** "1–15 Dec 2026" */
export const formatDateRange = (from: string, to: string) =>
  dateFormat.formatRange(toDate(from), toDate(to));

export const formatCount = (n: number) => n.toLocaleString("en-MY");
