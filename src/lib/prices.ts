/**
 * API list prices per million tokens, for prompts up to 100k tokens.
 * Source: https://platform.claude.com/docs/en/about-claude/pricing
 * Confirmed 2026-12-24.
 *
 * Keyed by API model id, which is a protocol value from the environment, not
 * one of the model names Preflight shows a person. Those live in the rulebook.
 *
 * Thinking tokens are billed as output, so they are charged at the output rate.
 */
export const pricePerMillionUsd: Record<
  string,
  { input: number; output: number; cacheRead: number }
> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-sonnet-5-6": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-opus-5-6": { input: 4, output: 20, cacheRead: 0.2 },
};

export type TokenCounts = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

/**
 * What one call cost, as far as list prices can say. Cache reads have
 * their own price per model, and 5-minute cache writes bill at 1.25 times the
 * input rate.
 * Returns null for a model with no price on file, rather than guessing.
 */
export function estimateCostUsd(model: string, usage: TokenCounts): number | null {
  const price = pricePerMillionUsd[model];
  if (price === undefined) return null;

  const input =
    usage.inputTokens * price.input +
    usage.cacheReadTokens * price.cacheRead +
    usage.cacheWriteTokens * price.input * 1.25;

  return (input + usage.outputTokens * price.output) / 1_000_000;
}
