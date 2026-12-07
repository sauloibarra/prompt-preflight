import {
  noUsage,
  type Analyst,
  type ClassifyOutcome,
  type RewriteChunk,
  type RewriteInput,
  type Usage,
} from "@/lib/claude";
import type { Classification } from "@/lib/types";

export const usage = (over: Partial<Usage> = {}): Usage => ({ ...noUsage, ...over });

export type FakeAnalyst = Analyst & {
  readonly rewriteCalls: RewriteInput[];
  readonly classifyCalls: string[];
};

/** Stands in for the API so the tests spend nothing. */
export function fakeAnalyst(options: {
  classify?: ClassifyOutcome;
  classifyThrows?: unknown;
  /** A fresh outcome per attempt, so a retry can be tested. */
  classifySequence?: ClassifyOutcome[];
  rewrite?: RewriteChunk[];
  rewriteThrowsAfter?: number;
}): FakeAnalyst {
  const rewriteCalls: RewriteInput[] = [];
  const classifyCalls: string[] = [];
  const sequence = options.classifySequence ? [...options.classifySequence] : null;

  return {
    rewriteCalls,
    classifyCalls,

    async classify(prompt: string): Promise<ClassifyOutcome> {
      classifyCalls.push(prompt);
      if (options.classifyThrows !== undefined) throw options.classifyThrows;
      if (sequence !== null) {
        const next = sequence.shift();
        if (next === undefined) throw new Error("fake ran out of classify outcomes");
        return next;
      }
      if (options.classify === undefined) throw new Error("fake has no classify outcome");
      return options.classify;
    },

    async *rewrite(input: RewriteInput): AsyncIterable<RewriteChunk> {
      rewriteCalls.push(input);
      const chunks = options.rewrite ?? [];
      for (const [index, chunk] of chunks.entries()) {
        if (options.rewriteThrowsAfter === index) throw new Error("connection dropped");
        yield chunk;
      }
      if (options.rewriteThrowsAfter === chunks.length) throw new Error("connection dropped");
    },
  };
}

export const okClassify = (classification: Classification): ClassifyOutcome => ({
  status: "ok",
  classification,
  usage: usage({ inputTokens: 1200, outputTokens: 180, thinkingTokens: 90 }),
});

export const deltas = (...texts: string[]): RewriteChunk[] => [
  ...texts.map((text) => ({ type: "delta" as const, text })),
  { type: "end" as const, usage: usage({ inputTokens: 900, outputTokens: 400, thinkingTokens: 120 }), truncated: false },
];
