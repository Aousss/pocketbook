import { describe, expect, it } from "vitest";
import { isoWeek, lastMonths, lastWeeks, niceTicks, percentChange, periodRanges, weekStart } from "./periods";

describe("weeks", () => {
  it("starts weeks on Monday", () => {
    expect(weekStart("2026-12-16")).toBe("2026-12-14"); // Wednesday
    expect(weekStart("2026-12-14")).toBe("2026-12-14"); // Monday
    expect(weekStart("2026-12-20")).toBe("2026-12-14"); // Sunday
  });

  it.each([
    ["2026-12-16", 51],
    ["2026-01-01", 1], // Thursday
    ["2027-01-01", 53], // Friday, still in 2026's last week
    ["2021-01-03", 53],
    ["2026-12-31", 53],
  ])("isoWeek(%s) = %d", (iso, week) => expect(isoWeek(iso)).toBe(week));

  it("lists the last weeks oldest first", () => {
    expect(lastWeeks("2026-12-16", 3)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
  });
});

describe("periodRanges", () => {
  it("month", () =>
    expect(periodRanges("month", "2026-03-15")).toEqual({
      current: { start: "2026-03-01", end: "2026-03-31" },
      previous: { start: "2026-02-01", end: "2026-02-28" },
    }));

  it("month across a year", () =>
    expect(periodRanges("month", "2027-01-05").previous).toEqual({ start: "2026-12-01", end: "2026-12-31" }));

  it("quarter", () =>
    expect(periodRanges("quarter", "2026-11-30")).toEqual({
      current: { start: "2026-10-01", end: "2026-12-31" },
      previous: { start: "2026-07-01", end: "2026-09-30" },
    }));

  it("week", () =>
    expect(periodRanges("week", "2026-12-16")).toEqual({
      current: { start: "2026-12-14", end: "2026-12-20" },
      previous: { start: "2026-12-07", end: "2026-12-13" },
    }));

  it("lists months oldest first across a year", () =>
    expect(lastMonths("2027-02-10", 3)).toEqual(["2026-12-01", "2027-01-01", "2027-02-01"]));
});

describe("numbers", () => {
  it("percentChange", () => {
    expect(percentChange(110, 100)).toBeCloseTo(10);
    expect(percentChange(-50, -100)).toBeCloseTo(50);
    expect(percentChange(5, 0)).toBeNull();
  });

  it.each([
    [8420, 10000, 2500],
    [1410, 2000, 500],
    [3, 4, 1],
    [0, 4, 1],
  ])("niceTicks(%d) → max %d", (value, max, step) => {
    const t = niceTicks(value);
    expect(t.max).toBe(max);
    expect(t.ticks[1]).toBe(step);
    expect(t.max).toBeGreaterThanOrEqual(value);
  });
});
