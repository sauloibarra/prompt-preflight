import {
  classifyAttempts,
  classifyMaxTokens,
  maxPromptChars,
  rewriteMaxTokens,
} from "./config";
import { estimateCostUsd } from "./prices";

/**
 * The daily cap, computed from the budget rather than guessed (ADR D7.4):
 *
 *   dailyCap = floor(MONTHLY_BUDGET_USD / 31 / costPerCheck)
 *
 * 31 rather than the length of the month, so the cap never rises in February.
 *
 * A bad input returns 0, which closes the tap and shows "Daily limit reached".
 * A misconfigured environment variable should stop spending, not crash the
 * route and not spend without a limit.
 */
export function dailyCap(monthlyBudgetUsd: number, costPerCheckUsd: number): number {
  if (!Number.isFinite(monthlyBudgetUsd) || monthlyBudgetUsd <= 0) return 0;
  if (!Number.isFinite(costPerCheckUsd) || costPerCheckUsd <= 0) return 0;
  return Math.floor(monthlyBudgetUsd / 31 / costPerCheckUsd);
}

/**
 * Room for the fixed part of each call's input: the system prompt, and for
 * call 1 the schema with its field descriptions. Measured at about 2,300
 * tokens for call 1 and 1,100 for call 2 (ADR D6) with a short prompt, so
 * 2,000 on top of a full-length prompt is generous for both.
 */
const systemOverheadTokens = 2_000;

/**
 * The most input one call can carry. One token per character is worse than any
 * real tokenizer manages, which is the point: an adversary choosing dense
 * script gets far more tokens per character than English, and input is the
 * cheap half of the bill, so being wrong here costs almost nothing.
 */
const worstInputTokens = maxPromptChars + systemOverheadTokens;

const noCache = { cacheReadTokens: 0, cacheWriteTokens: 0 };

/**
 * What one check costs when somebody picks the expensive end of every range at
 * once: a full-length prompt, both calls driven to their output ceilings, and
 * call 1 retried (security review H2).
 *
 * The cap used to divide the budget by an *average* measured on ordinary
 * prompts, which an adversary is under no obligation to send. Measured
 * $0.00078 against a worst case of roughly eight times that meant the stated
 * $150 budget bounded a request count, not an amount of money.
 *
 * Everything here is derived from the price table and the ceilings in
 * config.ts, so moving call 2 to a different model re-prices the cap instead of
 * silently invalidating it (security review M4). A model with no price on file
 * returns NaN, which `dailyCap` turns into a cap of 0: the tap closes rather
 * than opening on a number nobody can compute.
 */
export function worstCaseCostPerCheck(classifyModel: string, rewriteModel: string): number {
  const classify = estimateCostUsd(classifyModel, {
    inputTokens: worstInputTokens,
    outputTokens: classifyMaxTokens,
    ...noCache,
  });
  const rewrite = estimateCostUsd(rewriteModel, {
    inputTokens: worstInputTokens,
    outputTokens: rewriteMaxTokens,
    ...noCache,
  });

  if (classify === null || rewrite === null) return Number.NaN;
  return classify * classifyAttempts + rewrite;
}
