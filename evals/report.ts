import { estimateCostUsd } from "@/lib/prices";
import type { Usage } from "@/lib/claude";

export type CallRecord = { model: string; usage: Usage; ms: number };

export function sumUsage(records: readonly CallRecord[]): Usage {
  return records.reduce<Usage>(
    (total, record) => ({
      inputTokens: total.inputTokens + record.usage.inputTokens,
      outputTokens: total.outputTokens + record.usage.outputTokens,
      thinkingTokens: total.thinkingTokens + record.usage.thinkingTokens,
      cacheReadTokens: total.cacheReadTokens + record.usage.cacheReadTokens,
      cacheWriteTokens: total.cacheWriteTokens + record.usage.cacheWriteTokens,
    }),
    { inputTokens: 0, outputTokens: 0, thinkingTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
  );
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? 0;
  return ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

export function percentile(values: readonly number[], fraction: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.floor(fraction * sorted.length));
  return sorted[index] ?? 0;
}

/**
 * Averages per check, which is what the ADR cost table quotes. Thinking tokens
 * are already inside the output count, so they are shown rather than added.
 */
export function costReport(records: readonly CallRecord[], checks: number): string {
  const byModel = new Map<string, CallRecord[]>();
  for (const record of records) {
    byModel.set(record.model, [...(byModel.get(record.model) ?? []), record]);
  }

  const lines: string[] = [];
  let totalUsd = 0;

  for (const [model, calls] of byModel) {
    const usage = sumUsage(calls);
    const cost = estimateCostUsd(model, usage);
    if (cost !== null) totalUsd += cost;
    const costText = cost === null ? "cost unknown, no price on file" : "$" + cost.toFixed(4);
    lines.push(
      "  " +
        model +
        ": " +
        calls.length +
        " calls, in " +
        usage.inputTokens +
        ", out " +
        usage.outputTokens +
        " (thinking " +
        usage.thinkingTokens +
        "), cache read " +
        usage.cacheReadTokens +
        ", " +
        costText,
    );
  }

  const perCheck = checks === 0 ? 0 : totalUsd / checks;
  lines.push("  total $" + totalUsd.toFixed(4) + " over " + checks + " checks");
  lines.push("  per check $" + perCheck.toFixed(5));
  lines.push(
    "  checks per $200 of credit: " + (perCheck === 0 ? "n/a" : String(Math.floor(200 / perCheck))),
  );

  return lines.join("\n");
}
