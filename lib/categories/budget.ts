// Budget maths for one category in one month. Amounts in sen, spending positive.

export type BudgetInput = {
  budgetSen: number | null;
  spentSen: number;
  rollover: boolean;
  /** Last month's spending, used when unused budget carries over. */
  previousSpentSen: number;
};

export type BudgetStatus = {
  limitSen: number; // budget plus any carried-over amount
  carriedSen: number;
  percent: number; // spent / limit, can exceed 100
  leftSen: number; // negative when over
  over: boolean;
  nearLimit: boolean; // at or above 90%
};

/**
 * Null when the category has no budget.
 * shortcut: rollover carries only last month's leftover (not a running balance); chain months if users ask.
 */
export function budgetStatus(input: BudgetInput): BudgetStatus | null {
  if (input.budgetSen === null) return null;
  const carriedSen = input.rollover ? Math.max(0, input.budgetSen - input.previousSpentSen) : 0;
  const limitSen = input.budgetSen + carriedSen;
  const percent = limitSen > 0 ? (input.spentSen / limitSen) * 100 : input.spentSen > 0 ? Infinity : 0;
  return {
    limitSen,
    carriedSen,
    percent,
    leftSen: limitSen - input.spentSen,
    over: input.spentSen > limitSen,
    nearLimit: percent >= 90,
  };
}

/** Average of monthly amounts, counting months with no spending as zero. */
export const average = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

export const categoryColours = [
  "#514de2", // primary
  "#007a6d", // accent
  "#3b82f6", // info
  "#f59e0b", // warning
  "#e11d48", // danger
  "#16a34a", // success
  "#a9b4ff", // primary 300
  "#626a74", // neutral
];
