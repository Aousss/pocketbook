import { describe, expect, it } from "vitest";
import { autoMatchColumns, missingRequired } from "./columns";
import { importRowSchema, mapRows, rowKey } from "./rows";
import { detectDayFirst, parseAmountToSen, parseDate, parseType } from "./values";
import { formatDate, formatDateRange, formatSen } from "../format";

describe("parseAmountToSen", () => {
  it.each([
    ["186.40", 18640],
    ["-186.40", -18640],
    ["RM 1,234.50", 123450],
    ["−RM 186.40", -18640],
    ["RM -5", -500],
    ["(12.00)", -1200],
    ["12.00-", -1200],
    ["+6,800.00", 680000],
    ["0.1", 10],
    [".5", 50],
    ["0", 0],
  ])("%s → %d", (raw, sen) => expect(parseAmountToSen(raw)).toBe(sen));

  it.each(["", "abc", "12.3.4", "RM", "1e5"])("rejects %j", (raw) =>
    expect(parseAmountToSen(raw)).toBeNull(),
  );
});

describe("parseDate", () => {
  it.each([
    ["2026-12-15", "2026-12-15"],
    ["2026/12/5 10:30", "2026-12-05"],
    ["15/12/2026", "2026-12-15"],
    ["5-12-26", "2026-12-05"],
    ["15 Dec 2026", "2026-12-15"],
    ["15-Dec-2026", "2026-12-15"],
    ["15 December 2026", "2026-12-15"],
    ["Dec 15, 2026", "2026-12-15"],
  ])("%s → %s", (raw, iso) => expect(parseDate(raw)).toBe(iso));

  it("reads month-first when told", () => expect(parseDate("12/05/2026", false)).toBe("2026-12-05"));

  it.each(["", "31/02/2026", "yesterday", "15 Foo 2026", "2026-13-01"])("rejects %j", (raw) =>
    expect(parseDate(raw)).toBeNull(),
  );

  it("detects month-first columns", () => {
    expect(detectDayFirst(["01/02/2026", "12/15/2026"])).toBe(false);
    expect(detectDayFirst(["01/02/2026", "15/12/2026"])).toBe(true);
    expect(detectDayFirst(["01/02/2026"])).toBe(true);
  });
});

describe("parseType", () => {
  it.each([
    ["Income", "income"],
    ["CR", "income"],
    ["Expense", "expense"],
    ["debit", "expense"],
    ["Transfer", null],
    ["", null],
  ])("%s → %s", (raw, type) => expect(parseType(raw)).toBe(type));
});

describe("autoMatchColumns", () => {
  it("matches the design's tracker export", () => {
    const m = autoMatchColumns(["date", "note", "amount", "category", "type", "wallet"]);
    expect(m).toEqual({ date: 0, description: 1, amount: 2, category: 3, type: 4, account: 5, id: null, subcategory: null });
    expect(missingRequired(m)).toEqual([]);
  });

  it("matches partial names and reports what is missing", () => {
    const m = autoMatchColumns(["﻿Transaction Date", "Merchant Name", "Debit", "Credit"]);
    expect(m.date).toBe(0);
    expect(m.description).toBe(1);
    expect(missingRequired(m).map((f) => f.key)).toEqual(["amount"]);
  });

  it("never uses one column twice", () => {
    const m = autoMatchColumns(["Date", "Amount"]);
    expect(m.date).toBe(0);
    expect(m.amount).toBe(1);
    expect(m.description).toBeNull();
  });
});

// Same columns as the user's tracker app export ("Records" sheet), with made-up rows.
const budgetHeaders = [
  "Ledger", "Category", "Subcategory", "Currency", "Price", "Account", "Recorder", "Date", "Time", "Tag",
  "Note", "Transaction", "source_uid", "record_type", "transfer_type", "category_name", "note", "original_amount",
];
const budgetRow = (over: Partial<Record<string, string>>) =>
  budgetHeaders.map((h) => over[h] ?? "");

describe("tracker app export format", () => {
  it("matches its columns", () => {
    expect(autoMatchColumns(budgetHeaders)).toEqual({
      date: 7, description: 10, amount: 4, category: 1, type: 11, account: 5, id: 12, subcategory: 2,
    });
  });

  it("maps rows, falling back to subcategory then category for empty notes", () => {
    const mapping = autoMatchColumns(budgetHeaders);
    const { rows, skipped } = mapRows(
      [
        budgetRow({ Date: "2026-11-30", Price: "11.12", Category: "Food & Drink", Subcategory: "Dinner", Note: "Nasi goreng ", Transaction: "Expense", Account: "Shopee Pay", source_uid: "111___defaultOwner__" }),
        budgetRow({ Date: "2026-11-30", Price: "4", Category: "Food & Drink", Subcategory: "Lunch", Transaction: "Expense", source_uid: "222___defaultOwner__" }),
        budgetRow({ Date: "2026-11-25", Price: "1,999", Category: "Salary", Transaction: "Income", source_uid: "333___defaultOwner__" }),
      ],
      mapping,
    );
    expect(skipped).toEqual([]);
    expect(rows.map((r) => [r.description, r.amountSen, r.type, r.account])).toEqual([
      ["Nasi goreng", -1112, "expense", "Shopee Pay"],
      ["Lunch", -400, "expense", null],
      ["Salary", 199900, "income", null],
    ]);
    expect(rows.map(rowKey)).toEqual(["id|111___defaultOwner__", "id|222___defaultOwner__", "id|333___defaultOwner__"]);
    for (const row of rows) expect(importRowSchema.safeParse(row).success).toBe(true);
  });
});

describe("mapRows", () => {
  const mapping = { date: 0, description: 1, amount: 2, category: 3, type: 4, account: 5, id: null };

  it("signs amounts from the type column, and from the amount when no type", () => {
    const { rows } = mapRows(
      [
        ["15/12/2026", "Grocer's Market", "186.40", "Food & dining", "Expense", "Maybank Debit"],
        ["14/12/2026", "Salary", "6800", "Income", "Income", ""],
        ["13/12/2026", "Refund", "-20", "", "", ""],
      ],
      mapping,
    );
    expect(rows.map((r) => [r.amountSen, r.type])).toEqual([
      [-18640, "expense"],
      [680000, "income"],
      [-2000, "expense"],
    ]);
    expect(rows[1].account).toBeNull();
    expect(rows[2].category).toBeNull();
  });

  it("skips unreadable rows with a reason, and ignores blank rows", () => {
    const { rows, skipped } = mapRows(
      [
        ["not a date", "A", "1", "", "", ""],
        ["15/12/2026", "B", "abc", "", "", ""],
        ["15/12/2026", "", "1", "", "", ""],
        ["", "", "", "", "", ""],
        ["15/12/2026", "OK", "1", "", "", ""],
      ],
      mapping,
    );
    expect(rows).toHaveLength(1);
    expect(skipped).toEqual([
      { sourceRow: 2, reason: "date not readable" },
      { sourceRow: 3, reason: "amount not readable" },
      { sourceRow: 4, reason: "no description" },
    ]);
  });

  it("keeps identical rows in one file apart, but gives a re-import the same keys", () => {
    const data = [
      ["15/12/2026", "Coffee", "-9.50", "", "", ""],
      ["15/12/2026", "coffee ", "-9.50", "", "", ""],
    ];
    const first = mapRows(data, mapping).rows.map(rowKey);
    const again = mapRows(data, mapping).rows.map(rowKey);
    expect(new Set(first).size).toBe(2);
    expect(again).toEqual(first);
  });

  it("produces rows the server's schema accepts", () => {
    const { rows } = mapRows(
      [
        ["15/12/2026", "Grocer's Market", "186.40", "Food & dining", "Expense", "Maybank Debit"],
        ["14/12/2026", "Salary", "6800", "", "", ""],
        ["13/12/2026", "Free sample", "0", "", "", ""],
      ],
      mapping,
    );
    for (const row of rows) expect(importRowSchema.safeParse(row).success).toBe(true);
  });

  it("schema rejects an income row with a negative amount", () => {
    const [row] = mapRows([["14/12/2026", "Salary", "6800", "", "", ""]], mapping).rows;
    expect(importRowSchema.safeParse({ ...row, amountSen: -1 }).success).toBe(false);
  });

  it("flags transfers", () => {
    const { rows } = mapRows([["15/12/2026", "To savings", "-100", "Transfer", "", ""]], mapping);
    expect(rows[0].isTransfer).toBe(true);
  });
});

describe("format", () => {
  it("formats money like the design", () => {
    expect(formatSen(-18640)).toBe("−RM 186.40");
    expect(formatSen(680000, { sign: true })).toBe("+RM 6,800.00");
    expect(formatSen(0, { sign: true })).toBe("RM 0.00");
  });

  it("formats dates like the design", () => {
    expect(formatDate("2026-12-15")).toBe("15 Dec 2026");
    expect(formatDateRange("2026-12-01", "2026-12-15")).toMatch(/^1\s?–\s?15 Dec 2026$/);
  });
});
