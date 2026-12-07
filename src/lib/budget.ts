/**
 * The daily cap, computed from the budget rather than guessed (ADR D7.4):
 *
 *   dailyCap = floor(MONTHLY_BUDGET_USD / 31 / measuredCostPerCheck)
 *
 * 31 rather than the length of the month, so the cap never rises in February.
 *
 * A bad input returns 0, which closes the tap and shows "Daily limit reached".
 * A misconfigured environment variable should stop spending, not crash the
 * route and not spend without a limit.
 */
export function dailyCap(monthlyBudgetUsd: number, measuredCostPerCheckUsd: number): number {
  if (!Number.isFinite(monthlyBudgetUsd) || monthlyBudgetUsd <= 0) return 0;
  if (!Number.isFinite(measuredCostPerCheckUsd) || measuredCostPerCheckUsd <= 0) return 0;
  return Math.floor(monthlyBudgetUsd / 31 / measuredCostPerCheckUsd);
}
