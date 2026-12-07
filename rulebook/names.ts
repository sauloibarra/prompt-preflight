/**
 * Every product, model and effort name Preflight can show.
 *
 * SPEC 3.4 and ADR D10: these strings live here and in environment variables
 * only. A component or a rule condition may reference these constants, but the
 * literal text must never be written anywhere else.
 *
 * Naming notes, from reading the sources on 2026-12-06:
 *  - The docs call the Claude Code feature "Projects". Claude's own app has a
 *    different thing also called a project, so the two are named apart here.
 *  - Chat and Cowork are now one Claude, so the two entries below are two ways
 *    of using one product rather than two products.
 */
export const PRODUCT = {
  claudeCode: "Claude Code",
  claudeCodeProjects: "Claude Code, in a project",
  claudeTask: "Claude, as a multi-step task",
  claudeChat: "Claude, as a chat",
  claudeInChrome: "Claude in Chrome",
  claudeDuet: "Claude Duet",
  apiPromptGuide: "Anthropic's prompt engineering guide",
} as const;

export const MODEL = {
  haiku: "Haiku",
  sonnet: "Sonnet",
  opus: "Opus",
  fable: "Fable",
  noChoice: "No choice to make",
} as const;

export const EFFORT = {
  modelDefault: "The model's Default",
  lowOrMedium: "Low or Medium",
  raiseAboveDefault: "Above Default",
  extraHigh: "Extra high",
  max: "Max",
  decidedForYou: "Not a setting you choose",
} as const;

export type ProductName = (typeof PRODUCT)[keyof typeof PRODUCT];
export type ModelName = (typeof MODEL)[keyof typeof MODEL];
export type EffortName = (typeof EFFORT)[keyof typeof EFFORT];
