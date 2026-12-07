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
    inputKind: z
      .enum(["prompt", "question_about_claude", "api_system_prompt", "not_a_prompt"])
      .describe(
        "What the text is. api_system_prompt means a role setup or template for an application built on the API, often with {{variables}}. not_a_prompt means random text, a single word, or something nobody could act on.",
      ),
    taskType: z
      .enum([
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
      ])
      .describe(
        "The kind of work being asked for. deliverable means it should hand back a finished artefact such as a report or spreadsheet. browser_action means acting on a website. monitoring means watching something over time.",
      ),
    size: z.enum(["quick", "medium", "large"]).describe("How much work it is in total."),
    touchesRepo: z.boolean().describe("The work reads or changes code in a repository."),
    needsLocalFiles: z.boolean().describe("The work needs files on the person's own computer."),
    needsOutsideService: z
      .boolean()
      .describe("The work needs data from, or an action in, another service such as a CRM or email."),
    needsWebsiteWithoutConnector: z
      .boolean()
      .describe(
        "The work means acting on a specific website by hand, with no sign that a ready integration exists for it.",
      ),
    wantsToolingChange: z
      .boolean()
      .describe("The person wants to change how their own Claude tooling looks or behaves."),
    recurring: z
      .enum(["none", "scheduled", "ongoing_responsibility"])
      .describe(
        "scheduled means it repeats at a stated time, like every Monday. ongoing_responsibility means a standing duty with no end, like never letting something go unanswered.",
      ),
    repeatedProcedure: z
      .boolean()
      .describe("The prompt reads like a playbook or set of steps the person will reuse."),
    reasoningDifficulty: z
      .enum(["low", "medium", "high"])
      .describe(
        "How hard the thinking is, not how long the work is. high means subtle problems, unfamiliar ground or a design decision.",
      ),
    longRunning: z.boolean().describe("Likely more than about thirty minutes of unattended work."),
    priorAttemptFailed: z
      .boolean()
      .describe("The prompt says an earlier attempt went wrong, or that Claude already failed at this."),
    correctnessCritical: z
      .boolean()
      .describe("Being wrong would cause real harm, such as money, safety, legal or published output."),
    ambiguity: z
      .enum(["low", "medium", "high"])
      .describe("How open the prompt is to being read a different way."),
    hasVerifiableCheck: z
      .boolean()
      .describe("There is already something that can say pass or fail, such as a test or a build."),
    missing: z
      .array(z.string())
      .max(5)
      .describe("Short labels for what the prompt leaves out that the work would need. At most five."),
    assumptions: z
      .array(z.string())
      .max(3)
      .describe("Short labels for what you had to guess. At most three."),
    secondReading: z
      .string()
      .optional()
      .describe("Only when ambiguity is high: one sentence on the other plausible reading."),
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
