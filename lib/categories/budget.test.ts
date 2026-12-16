import { describe, expect, it } from "vitest";
import { average, budgetStatus } from "./budget";

describe("budgetStatus", () => {
  it("is null without a budget", () =>
    expect(budgetStatus({ budgetSen: null, spentSen: 100, rollover: false, previousSpentSen: 0 })).toBeNull());

  it("matches the design card: RM 1,644 of RM 1,800", () =>
    expect(budgetStatus({ budgetSen: 180000, spentSen: 164400, rollover: false, previousSpentSen: 0 })).toMatchObject({
      limitSen: 180000, leftSen: 15600, over: false, nearLimit: true, percent: expect.closeTo(91.33, 1),
    }));

  it("reports overspending", () =>
    expect(budgetStatus({ budgetSen: 60000, spentSen: 61600, rollover: false, previousSpentSen: 0 })).toMatchObject({
      leftSen: -1600, over: true,
    }));

  it("carries last month's leftover, never a deficit", () => {
    expect(budgetStatus({ budgetSen: 60000, spentSen: 0, rollover: true, previousSpentSen: 50000 })).toMatchObject({
      carriedSen: 10000, limitSen: 70000,
    });
    expect(budgetStatus({ budgetSen: 60000, spentSen: 0, rollover: true, previousSpentSen: 90000 })?.carriedSen).toBe(0);
  });

  it("handles a zero budget", () => {
    expect(budgetStatus({ budgetSen: 0, spentSen: 0, rollover: false, previousSpentSen: 0 })).toMatchObject({ percent: 0, over: false });
    expect(budgetStatus({ budgetSen: 0, spentSen: 5, rollover: false, previousSpentSen: 0 })).toMatchObject({ over: true, nearLimit: true });
  });
});

it("averages months", () => {
  expect(average([150000, 164400, 0])).toBeCloseTo(104800);
  expect(average([])).toBe(0);
});
