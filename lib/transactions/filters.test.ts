import { describe, expect, it } from "vitest";
import { escapeLike, filtersToHref, parseFilters, periodStart } from "./filters";

describe("parseFilters", () => {
  it("falls back to defaults for missing or invalid values", () => {
    expect(parseFilters({ category: "nope", type: "both", period: "decade", page: "-2" })).toEqual({
      q: "", categoryId: null, account: null, type: null, period: "all", page: 1,
    });
  });

  it("reads valid values", () => {
    const id = "6f1c2a7e-1b2c-4d3e-8f90-123456789abc";
    expect(
      parseFilters({ q: " coffee ", category: id, account: "Bank Islam", type: "expense", period: "3m", page: "3" }),
    ).toEqual({ q: "coffee", categoryId: id, account: "Bank Islam", type: "expense", period: "3m", page: 3 });
    expect(parseFilters({ category: "none" }).categoryId).toBe("none");
  });

  it("round-trips through the URL", () => {
    const f = parseFilters({ q: "nasi & teh", account: "TnG eWallet", period: "this-year", page: "2" });
    const href = filtersToHref(f, { tx: "abc" });
    expect(href).toBe("/transactions?q=nasi+%26+teh&account=TnG+eWallet&period=this-year&page=2&tx=abc");
    expect(parseFilters(Object.fromEntries(new URL(href, "http://x").searchParams))).toEqual(f);
    expect(filtersToHref(parseFilters({}))).toBe("/transactions");
  });
});

describe("periodStart", () => {
  const today = new Date("2026-12-16T10:00:00Z");
  it.each([
    ["all", null],
    ["this-month", "2026-12-01"],
    ["3m", "2026-10-01"],
    ["6m", "2026-07-01"],
    ["this-year", "2026-01-01"],
  ] as const)("%s → %s", (period, start) => expect(periodStart(period, today)).toBe(start));

  it("crosses the year boundary", () => expect(periodStart("3m", new Date("2027-01-05T00:00:00Z"))).toBe("2026-11-01"));
});

it("escapes LIKE wildcards", () => expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\"));
