import type { Classification } from "@/lib/types";

/**
 * One hand-written case: the features call 1 would return for a prompt, and
 * what the rules engine must decide from them.
 *
 * `prompt` is documentation. The rules engine never sees prompt text.
 *
 * Expectations name rule ids rather than labels, because a rule id is the
 * stable thing and two rules can share a label. The cases from SPEC 6.1 also
 * assert the label, using the constants from the rulebook.
 */
export type Fixture = {
  name: string;
  prompt: string;
  /** True for the ten cases listed in SPEC 6.1. */
  spec?: boolean;
  classification: Classification;
  expect: {
    rewrite?: boolean;
    message?: string;
    /** Labels, only where SPEC 6.1 names one. */
    productLabel?: string;
    modelLabel?: string;
    effortLabel?: string;
    /** Rule ids. */
    product?: string | null;
    model?: string | null;
    effort?: string | null;
    /** Rule ids that must all appear. */
    upgrades?: string[];
    warnings?: string[];
    notes?: string[];
    alternate?: boolean;
    /** Rule ids that must appear nowhere in the decision. */
    absent?: string[];
  };
};

/** A prompt with nothing special about it. Each fixture overrides what matters. */
export const neutral: Classification = {
  inputKind: "prompt",
  taskType: "question",
  size: "quick",
  touchesRepo: false,
  needsLocalFiles: false,
  needsOutsideService: false,
  needsWebsiteWithoutConnector: false,
  wantsToolingChange: false,
  recurring: "none",
  repeatedProcedure: false,
  reasoningDifficulty: "low",
  longRunning: false,
  priorAttemptFailed: false,
  correctnessCritical: false,
  ambiguity: "low",
  hasVerifiableCheck: false,
  missing: [],
  assumptions: [],
};

export function classify(overrides: Partial<Classification>): Classification {
  return { ...neutral, ...overrides };
}
