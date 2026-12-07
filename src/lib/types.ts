import { z } from "zod";

/**
 * What model call 1 returns (SPEC 3.1).
 *
 * This Zod schema is the single source of truth for the shape. M2 derives the
 * API's `output_config.format` JSON schema from it with `z.toJSONSchema`, so the
 * schema the model is held to and the type the rules engine reads cannot drift.
 *
 * Call 1 returns features only. It never names a product, model or effort level.
 */
export const classificationSchema = z
  .object({
    inputKind: z.enum(["prompt", "question_about_claude", "api_system_prompt", "not_a_prompt"]),
    taskType: z.enum([
      "question",
      "writing",
      "research",
      "deliverable",
      "code_change",
      "code_review",
      "browser_action",
      "monitoring",
      "data_analysis",
      "other",
    ]),
    size: z.enum(["quick", "medium", "large"]),
    touchesRepo: z.boolean(),
    needsLocalFiles: z.boolean(),
    needsOutsideService: z.boolean(),
    needsWebsiteWithoutConnector: z.boolean(),
    wantsToolingChange: z.boolean(),
    recurring: z.enum(["none", "scheduled", "ongoing_responsibility"]),
    repeatedProcedure: z.boolean(),
    reasoningDifficulty: z.enum(["low", "medium", "high"]),
    longRunning: z.boolean(),
    priorAttemptFailed: z.boolean(),
    correctnessCritical: z.boolean(),
    ambiguity: z.enum(["low", "medium", "high"]),
    hasVerifiableCheck: z.boolean(),
    missing: z.array(z.string()).max(5),
    assumptions: z.array(z.string()).max(3),
    secondReading: z.string().optional(),
  })
  .strict();

export type Classification = z.infer<typeof classificationSchema>;

/** Fields of a Classification that a rule may test. */
export type ClassificationField = keyof Classification;

/**
 * Ordered scales, so a rule can say `{ atLeast: "medium" }` instead of listing
 * every value above a threshold.
 */
export const scales = {
  size: ["quick", "medium", "large"],
  reasoningDifficulty: ["low", "medium", "high"],
  ambiguity: ["low", "medium", "high"],
  recurring: ["none", "scheduled", "ongoing_responsibility"],
} as const satisfies Partial<Record<ClassificationField, readonly string[]>>;

export type ScaleField = keyof typeof scales;

export type Scalar = string | number | boolean;

/**
 * How a rule tests one field. A bare scalar means equality.
 */
export type Matcher =
  | Scalar
  | { oneOf: readonly Scalar[] }
  | { not: Scalar }
  | { atLeast: string };

/**
 * A rule's condition (SPEC 3.4). Decided values from earlier steps are
 * testable too, because the product limits the model and the model limits the
 * effort (SPEC section 2).
 */
export type RuleWhen = Partial<Record<ClassificationField, Matcher>> & {
  product?: Matcher;
  model?: Matcher;
  effort?: Matcher;
};

export type RuleKind = "product" | "model" | "effort" | "upgrade" | "warning" | "rewrite";

/**
 * Trust tier (ADR D3). Only tier 1 decides the verdict. Tier 2 shapes notes,
 * upgrades and rewrites. Tier 3 is opinion, shown and never decisive.
 */
export type Tier = 1 | 2 | 3;

export type RuleSource = {
  url: string;
  title: string;
  tier: Tier;
  author?: string;
};

export type Rule = {
  id: string;
  kind: RuleKind;
  when: RuleWhen;
  /** Higher wins within a kind. */
  priority: number;
  label: string;
  /** One plain sentence, paraphrased from the source. Never quoted at length. */
  why: string;
  firstStep?: string;
  /**
   * A rule that advises without competing to be the pick. Used for tips and for
   * tactics that do not change the setting, such as `ultrathink`.
   */
  note?: boolean;
  source: RuleSource;
  /** ISO date. The day someone opened the source and confirmed the claim. */
  lastVerified: string;
};

/** What the browser shows for one line of the verdict (SPEC 3.3). */
export type Pick = {
  label: string;
  why: string;
  firstStep?: string;
  ruleIds: string[];
};

export type RulebookMeta = {
  version: string;
  verified: string;
};

/**
 * What `decide` returns. The browser payload (SPEC 3.3 `Verdict`) is this plus
 * the streamed rewrite from model call 2, which M2 adds.
 */
export type Decision = {
  inputKind: Classification["inputKind"];
  /** Whether model call 2 should run at all (SPEC section 4). */
  rewrite: boolean;
  /** Shown instead of a verdict for input that is not a prompt to rewrite. */
  message?: string;
  product: Pick | null;
  model: Pick | null;
  effort: Pick | null;
  /** The other plausible reading, when the prompt was ambiguous. */
  alternate?: Pick;
  /** Advice that does not decide anything. Tips, and tactics like `ultrathink`. */
  notes: Pick[];
  upgrades: Pick[];
  warnings: Pick[];
  rules: RulebookMeta;
};
