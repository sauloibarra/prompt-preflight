import { writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { afterAll, describe, expect, it } from "vitest";
import { analyze, type AnalyzeEvent, type AnalyzeMetrics } from "@/lib/analyze";
import { createAnalyst, type Analyst } from "@/lib/claude";
import { readModelConfig, type ModelConfig } from "@/lib/env";
import { findBlanks, findInventedSpecifics } from "@/lib/rewrite-parse";
import { classifyCases } from "./classify-cases";
import { rewriteCases } from "./rewrite-cases";
import { costReport, median, percentile, type CallRecord } from "./report";

/**
 * These evals call the API and spend credits. They are never part of `npm run
 * check` or CI (SPEC 6.2). Run them with `npm run evals`, on purpose.
 *
 * What they produce:
 *  - accuracy on the four scored classification fields, against a 90% target
 *  - a hard check that no rewrite invented a file name, number or date
 *  - time to verdict, against the 2 second target
 *  - measured tokens and cost per check, to replace the ADR's estimate
 *  - evals/blind-review.md, for a person to score the rewrites by hand
 */

const calls: CallRecord[] = [];
const verdictTimes: number[] = [];
const totalTimes: number[] = [];

let cachedConfig: ModelConfig | null = null;
let cachedAnalyst: Analyst | null = null;

function setup(): { config: ModelConfig; analyst: Analyst } {
  if (cachedConfig === null || cachedAnalyst === null) {
    cachedConfig = readModelConfig();
    cachedAnalyst = createAnalyst(new Anthropic(), cachedConfig);
  }
  return { config: cachedConfig, analyst: cachedAnalyst };
}

async function inBatches<T, R>(
  items: readonly T[],
  size: number,
  run: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += size) {
    const batch = items.slice(start, start + size);
    const settled = await Promise.all(batch.map((item, offset) => run(item, start + offset)));
    results.push(...settled);
    process.stdout.write(".");
  }
  process.stdout.write("\n");
  return results;
}

const scoredFields = ["inputKind", "taskType", "recurring", "touchesRepo"] as const;

describe("evals (these spend API credits)", () => {
  it(
    "classifies the four scored fields correctly at least 90% of the time",
    async () => {
      const { config, analyst } = setup();
      const misses: string[] = [];
      const fieldMisses = new Map<string, number>();

      const results = await inBatches(classifyCases, 5, async (testCase) => {
        const startedAt = Date.now();
        const outcome = await analyst.classify(testCase.prompt);
        const ms = Date.now() - startedAt;

        if (outcome.status !== "ok") {
          calls.push({ model: config.classifyModel, usage: outcome.usage, ms });
          return { ok: false, label: outcome.status };
        }

        calls.push({ model: config.classifyModel, usage: outcome.usage, ms });

        const wrong = scoredFields.filter(
          (field) => outcome.classification[field] !== testCase.expect[field],
        );
        for (const field of wrong) {
          fieldMisses.set(field, (fieldMisses.get(field) ?? 0) + 1);
        }

        if (wrong.length > 0) {
          const detail = wrong
            .map(
              (field) =>
                field +
                ": got " +
                String(outcome.classification[field]) +
                ", wanted " +
                String(testCase.expect[field]),
            )
            .join("; ");
          misses.push('  "' + testCase.prompt.slice(0, 60) + '" -> ' + detail);
        }

        return { ok: wrong.length === 0, label: "ok" };
      });

      const passed = results.filter((result) => result.ok).length;
      const rate = passed / results.length;

      console.log("\nClassification: " + passed + "/" + results.length + " exact on all four fields");
      for (const [field, count] of [...fieldMisses].sort((a, b) => b[1] - a[1])) {
        console.log("  " + field + " wrong " + count + " times");
      }
      if (misses.length > 0) {
        console.log("Misses:");
        for (const miss of misses) console.log(miss);
      }

      expect(rate).toBeGreaterThanOrEqual(0.9);
    },
    900_000,
  );

  it(
    "rewrites without inventing anything, and reaches a verdict inside 2 seconds",
    async () => {
      const { config, analyst } = setup();
      const invented: string[] = [];
      const blindRows: string[] = [];
      let missingBlanks = 0;

      await inBatches(rewriteCases, 4, async (testCase) => {
        const metrics: AnalyzeMetrics[] = [];
        const events: AnalyzeEvent[] = [];

        for await (const event of analyze(testCase.prompt, analyst, {
          onMetrics: (m) => metrics.push(m),
        })) {
          events.push(event);
        }

        const measured = metrics[0];
        if (measured !== undefined) {
          verdictTimes.push(measured.msToVerdict);
          totalTimes.push(measured.msTotal);
          calls.push({ model: config.rewriteModel, usage: measured.rewrite, ms: measured.msTotal });
        }

        const done = events.find((event) => event.type === "done");
        if (done?.type !== "done") {
          invented.push('  "' + testCase.prompt.slice(0, 50) + '" produced no rewrite');
          return;
        }

        const madeUp = findInventedSpecifics(testCase.prompt, done.rewrittenPrompt);
        if (madeUp.length > 0) {
          invented.push('  "' + testCase.prompt.slice(0, 50) + '" invented: ' + madeUp.join(", "));
        }

        if (testCase.expectBlank && findBlanks(done.rewrittenPrompt).length === 0) {
          missingBlanks += 1;
        }

        const verdict = events.find((event) => event.type === "verdict");
        const product = verdict?.type === "verdict" ? verdict.decision.product?.label : "unknown";

        blindRows.push(
          [
            "## " + testCase.prompt,
            "",
            "Recommended: " + String(product),
            "",
            "**A**",
            "",
            "```",
            testCase.prompt,
            "```",
            "",
            "**B**",
            "",
            "```",
            done.rewrittenPrompt,
            "```",
            "",
            "Which would you send? A / B / no difference:",
            "",
          ].join("\n"),
        );
      });

      console.log("\nRewrites: " + rewriteCases.length + " run");
      console.log("  invented a specific: " + invented.length);
      for (const line of invented) console.log(line);
      console.log(
        "  underspecified prompts with no blank left: " + missingBlanks + " (a soft signal, not a failure)",
      );
      console.log("  verdict ms: median " + median(verdictTimes) + ", p90 " + percentile(verdictTimes, 0.9));
      console.log("  whole check ms: median " + median(totalTimes) + ", p90 " + percentile(totalTimes, 0.9));

      writeFileSync(
        "evals/blind-review.md",
        [
          "# Blind rewrite review",
          "",
          "For each prompt below, A is the original and B is the rewrite, in that",
          "order every time. Scoring these honestly means reading B first, or",
          "getting somebody who has not seen this file to score them.",
          "",
          "Target: B preferred or equal on at least 85% (SPEC 6.2).",
          "",
          blindRows.join("\n"),
        ].join("\n"),
        "utf8",
      );
      console.log("  wrote evals/blind-review.md for a person to score");

      // Inventing a detail is the one failure that makes a rewrite harmful,
      // so it is a hard gate rather than a reported number.
      expect(invented).toEqual([]);
      expect(median(verdictTimes)).toBeLessThan(2_000);
    },
    900_000,
  );
});

afterAll(() => {
  if (calls.length === 0) return;
  const checks = Math.max(verdictTimes.length, 1);
  console.log("\nMeasured cost (list prices, no caching assumed):");
  console.log(costReport(calls, checks));
  console.log(
    "\nPut the per-check figure in the ADR cost table and in MEASURED_COST_PER_CHECK_USD.",
  );
});
