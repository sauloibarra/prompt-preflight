import type { Rule } from "@/lib/types";
import { EFFORT, MODEL, PRODUCT } from "./names";
import { SOURCES } from "./sources";

/**
 * Which effort level fits, limited by the product and model (SPEC section 2).
 *
 * The Help Center article names the levels and marks one as Default per model.
 * It does not say "one level above Default" for complex work, so the rule here
 * says what the article says: raise it.
 *
 * No rule recommends a thinking toggle. The same article says thinking cannot
 * be turned off in Claude for the current models, and that the toggle does not
 * appear for them.
 */
export const effortRules: readonly Rule[] = [
  {
    id: "effort.duet_default",
    kind: "effort",
    when: { product: PRODUCT.claudeDuet },
    priority: 100,
    label: EFFORT.duetDefault,
    why: "Duet works out how much effort standing work needs. The effort level you pick in its settings applies to chat and to tasks you start yourself.",
    source: SOURCES.duetGetStarted,
    lastVerified: "2026-12-24",
  },
  {
    id: "effort.max",
    kind: "effort",
    when: { correctnessCritical: true },
    priority: 70,
    label: EFFORT.max,
    why: "For the most difficult, correctness-critical work, Max is the level to choose, and it takes longer to answer.",
    source: SOURCES.effortSettings,
    lastVerified: "2026-12-24",
  },
  {
    id: "effort.extra_high",
    kind: "effort",
    when: { longRunning: true },
    priority: 60,
    label: EFFORT.extraHigh,
    why: "Extra high is designed for long-running coding and agentic tasks. It is available on Opus 4.7 and newer models.",
    source: SOURCES.effortSettings,
    lastVerified: "2026-12-24",
  },
  {
    id: "effort.raise",
    kind: "effort",
    when: { reasoningDifficulty: "high" },
    priority: 50,
    label: EFFORT.raiseAboveDefault,
    why: "For complex tasks, raise the effort level. For complex coding and agentic work on Opus 4.7 or newer, Extra high is the suggested first try.",
    source: SOURCES.effortSettings,
    lastVerified: "2026-12-24",
  },
  {
    id: "effort.low_or_medium",
    kind: "effort",
    when: { size: "quick", reasoningDifficulty: "low" },
    priority: 30,
    label: EFFORT.lowOrMedium,
    why: "Low and Medium work well for routine tasks and stretch your usage further.",
    source: SOURCES.effortSettings,
    lastVerified: "2026-12-24",
  },
  {
    id: "effort.model_default",
    kind: "effort",
    when: {},
    priority: 20,
    label: EFFORT.modelDefault,
    why: "Each model has a recommended effort level, marked as Default in the menu. For everyday work that is the one to leave alone.",
    source: SOURCES.effortSettings,
    lastVerified: "2026-12-24",
  },
  {
    id: "effort.note.ultrathink",
    kind: "effort",
    when: {
      product: { oneOf: [PRODUCT.claudeCode, PRODUCT.claudeCodeProjects] },
      reasoningDifficulty: "high",
    },
    priority: 15,
    note: true,
    label: "Add ultrathink to the one message that needs it",
    why: "When only the next message needs deeper reasoning, put ultrathink in that prompt instead of changing the setting.",
    source: SOURCES.codeBestPractices,
    lastVerified: "2026-12-24",
  },
  {
    id: "effort.note.lower_effort_before_smaller_model",
    kind: "effort",
    when: { model: MODEL.opus },
    priority: 10,
    note: true,
    label: "Lower the effort before you drop the model",
    why: "A newer model at medium or low effort often beats an older one at high or maximum effort, so try lowering effort on the newer model first.",
    source: SOURCES.academyEffortTutorial,
    lastVerified: "2026-12-24",
  },
];
