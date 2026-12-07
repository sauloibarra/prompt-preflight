import { maxPromptChars } from "./config";
import { apiFailureKind, noUsage, type Analyst, type Usage } from "./claude";
import { decide, rewriteRulesFor } from "./decide";
import { messages } from "./messages";
import { findBlanks, splitRewrite } from "./rewrite-parse";
import type { Decision } from "./types";

/**
 * What the route sends to the browser, in order (SPEC section 2).
 *
 * An `error` event means: drop everything streamed so far and show the text.
 * A refusal can arrive after some of the rewrite has been sent, and a refusal
 * must not leave partial output on screen (SPEC 6.3).
 */
export type AnalyzeEvent =
  | { type: "verdict"; decision: Decision }
  | { type: "rewrite_delta"; text: string }
  | { type: "notice"; text: string }
  | {
      type: "done";
      rewrittenPrompt: string;
      fillIn: string[];
      rewriteNotes: string[];
      assumptions: string[];
    }
  | { type: "error"; text: string };

export type AnalyzeMetrics = {
  classify: Usage;
  rewrite: Usage;
  /** Milliseconds until the verdict was ready, which is what people wait for. */
  msToVerdict: number;
  msTotal: number;
  failure?: string;
};

export type AnalyzeOptions = {
  /** Injected so a test can hold time still. */
  now?: () => number;
  /**
   * Token counts and timings, for the evals and for counters. Never prompt
   * text and never a rewrite (ADR D8).
   */
  onMetrics?: (metrics: AnalyzeMetrics) => void;
};

export async function* analyze(
  prompt: string,
  analyst: Analyst,
  options: AnalyzeOptions = {},
): AsyncGenerator<AnalyzeEvent> {
  const now = options.now ?? (() => Date.now());
  const startedAt = now();
  let classifyUsage: Usage = noUsage;
  let rewriteUsage: Usage = noUsage;
  let msToVerdict = 0;

  const report = (failure?: string): void => {
    options.onMetrics?.({
      classify: classifyUsage,
      rewrite: rewriteUsage,
      msToVerdict,
      msTotal: now() - startedAt,
      ...(failure === undefined ? {} : { failure }),
    });
  };

  if (prompt.trim().length === 0) {
    yield { type: "error", text: messages.notAPrompt };
    report("empty");
    return;
  }
  if (prompt.length > maxPromptChars) {
    yield { type: "error", text: messages.tooLong };
    report("too_long");
    return;
  }

  let outcome;
  try {
    outcome = await analyst.classify(prompt);
  } catch (error) {
    yield { type: "error", text: messages.resting };
    report(`classify_${apiFailureKind(error)}`);
    return;
  }

  classifyUsage = outcome.usage;

  if (outcome.status === "refusal") {
    yield { type: "error", text: messages.refusal };
    report("classify_refusal");
    return;
  }
  if (outcome.status === "unusable") {
    yield { type: "error", text: messages.tryAgain };
    report("classify_unusable");
    return;
  }

  const classification = outcome.classification;
  const decision = decide(classification);
  msToVerdict = now() - startedAt;

  yield { type: "verdict", decision };

  if (decision.message !== undefined) {
    yield { type: "notice", text: decision.message };
  }

  const product = decision.product?.label ?? null;

  if (!decision.rewrite || product === null) {
    yield {
      type: "done",
      rewrittenPrompt: "",
      fillIn: [],
      rewriteNotes: [],
      assumptions: classification.assumptions,
    };
    report();
    return;
  }

  let rewritten = "";
  let refused = false;

  try {
    for await (const chunk of analyst.rewrite({
      prompt,
      product,
      rules: rewriteRulesFor(classification, product),
    })) {
      if (chunk.type === "delta") {
        rewritten += chunk.text;
        yield { type: "rewrite_delta", text: chunk.text };
      } else if (chunk.type === "refusal") {
        refused = true;
      } else {
        rewriteUsage = chunk.usage;
      }
    }
  } catch (error) {
    yield { type: "error", text: messages.resting };
    report(`rewrite_${apiFailureKind(error)}`);
    return;
  }

  if (refused) {
    yield { type: "error", text: messages.refusal };
    report("rewrite_refusal");
    return;
  }

  const parsed = splitRewrite(rewritten);
  yield {
    type: "done",
    rewrittenPrompt: parsed.prompt,
    fillIn: findBlanks(parsed.prompt),
    rewriteNotes: parsed.notes,
    assumptions: classification.assumptions,
  };
  report();
}
