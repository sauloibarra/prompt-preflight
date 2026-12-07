/**
 * API list prices per million tokens, for prompts up to 100k tokens.
 * Source: https://platform.claude.com/docs/en/about-claude/pricing
 * Confirmed 2026-12-06.
 *
 * Keyed by API model id, which is a protocol value from the environment, not
 * one of the model names Preflight shows a person. Those live in the rulebook.
 *
 * Thinking tokens are billed as output, so they are charged at the output rate.
 */
export const pricePerMillionUsd: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-opus-5-5": { input: 4, output: 20 },
};

export type TokenCounts = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

/**
 * What one call cost, as far as list prices can say. Cache reads bill at about
 * a tenth and 5-minute cache writes at about 1.25 times the input rate.
 * Returns null for a model with no price on file, rather than guessing.
 */
export function estimateCostUsd(model: string, usage: TokenCounts): number | null {
  const price = pricePerMillionUsd[model];
  if (price === undefined) return null;

  const input =
    usage.inputTokens * price.input +
    usage.cacheReadTokens * price.input * 0.1 +
    usage.cacheWriteTokens * price.input * 1.25;

  return (input + usage.outputTokens * price.output) / 1_000_000;
}
