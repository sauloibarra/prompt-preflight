import type { Rule } from "@/lib/types";
import { MODEL, PRODUCT } from "./names";
import { SOURCES } from "./sources";

/**
 * Which model fits, limited by the product (SPEC section 2).
 *
 * The Claude Code docs say to start with Opus for most coding and to switch to
 * Sonnet for lighter, well-scoped tasks, so those rules carry that wording and
 * are scoped to the Claude Code products. For every
 * other product the deciding fact is the published price difference, and the
 * capability trade-off arrives as a tier 2 note instead, because a blog post
 * does not decide a verdict (ADR D3).
 *
 * There is no rule that picks Haiku for a person's own prompt. The tier 1
 * source for Haiku covers simple subagent tasks, which is a different thing, so
 * Haiku appears as a note rather than a pick.
 */
export const modelRules: readonly Rule[] = [
  {
    id: "model.duet_default",
    kind: "model",
    when: { product: PRODUCT.claudeDuet },
    priority: 100,
    label: MODEL.duetDefault,
    why: "Standing work like briefs, check-ins and scheduled tasks runs on Duet's own default model. The model you pick in its settings applies to chat and to tasks you start yourself.",
    source: SOURCES.duetGetStarted,
    lastVerified: "2026-12-24",
  },
  {
    id: "model.opus.code",
    kind: "model",
    when: {
      product: { oneOf: [PRODUCT.claudeCode, PRODUCT.claudeCodeProjects] },
      reasoningDifficulty: { atLeast: "medium" },
    },
    priority: 60,
    label: MODEL.opus,
    why: "Opus is the place to start for most coding and other complex, multi-step work.",
    source: SOURCES.codeCosts,
    lastVerified: "2026-12-24",
  },
  {
    id: "model.sonnet.code",
    kind: "model",
    when: {
      product: { oneOf: [PRODUCT.claudeCode, PRODUCT.claudeCodeProjects] },
      reasoningDifficulty: "low",
    },
    priority: 50,
    label: MODEL.sonnet,
    why: "Sonnet costs less than Opus and suits lighter, well-scoped coding tasks.",
    source: SOURCES.codeCosts,
    lastVerified: "2026-12-24",
  },
  {
    id: "model.opus.general",
    kind: "model",
    when: { reasoningDifficulty: "high" },
    priority: 45,
    label: MODEL.opus,
    why: "Opus is the most expensive of the general models per token, at $4 in and $20 out per million, so it is worth spending on genuinely hard work.",
    source: SOURCES.pricing,
    lastVerified: "2026-12-24",
  },
  {
    id: "model.sonnet.general",
    kind: "model",
    when: { reasoningDifficulty: { oneOf: ["low", "medium"] } },
    priority: 40,
    label: MODEL.sonnet,
    why: "Sonnet costs half what Opus does per token, at $2 in and $10 out per million against $4 and $20.",
    source: SOURCES.pricing,
    lastVerified: "2026-12-24",
  },
  {
    id: "model.note.haiku_is_for_speed",
    kind: "model",
    when: {
      product: { not: PRODUCT.claudeDuet },
      size: "quick",
      reasoningDifficulty: "low",
    },
    priority: 30,
    note: true,
    label: MODEL.haiku,
    why: "Haiku is built for high-frequency work where latency and cost matter, so it is worth trying on short, simple prompts.",
    source: SOURCES.modelsExplainedBlog,
    lastVerified: "2026-12-24",
  },
  {
    id: "model.note.smaller_or_larger",
    kind: "model",
    when: { product: { not: PRODUCT.claudeDuet }, priorAttemptFailed: true },
    priority: 25,
    note: true,
    label: "Did it not know enough, or not try hard enough?",
    why: "When Claude gets it wrong, that question sorts a model problem from an effort problem. Check the context you gave it before reaching for either knob.",
    source: SOURCES.modelAndEffortBlog,
    lastVerified: "2026-12-24",
  },
  {
    id: "model.note.fable",
    kind: "model",
    when: { product: { not: PRODUCT.claudeDuet }, priorAttemptFailed: true, longRunning: true },
    priority: 20,
    note: true,
    label: MODEL.fable,
    why: "If testing shows Opus struggling on work like this, Fable is the answer. It also costs the most per token, so it is worth saving for the work that needs it.",
    source: SOURCES.modelsExplainedBlog,
    lastVerified: "2026-12-24",
  },
];
