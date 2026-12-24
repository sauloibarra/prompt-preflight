import type { RuleSource } from "@/lib/types";

/** The author on rules that are this tool's own policy rather than Anthropic's. */
export const OWN_AUTHOR = "Preflight";

/**
 * Every source a rule may cite, in one place so the same page cannot be
 * described two different ways.
 *
 * Tiers (ADR D3):
 *   1  Anthropic docs and Help Center. Decides the verdict.
 *   2  Anthropic staff posts, talks, Academy. Shapes notes, upgrades, rewrites.
 *   3  Named community experts on an allowlist. Opinion only.
 *
 * `preflightPolicy` is this tool's own documented policy, not an Anthropic
 * claim. Its url is a path inside this repo and the UI must tag it as the
 * tool's own rule rather than a source to trust.
 */
export const SOURCES = {
  codePlatforms: {
    url: "https://code.claude.com/docs/en/platforms",
    title: "Where to run Claude Code",
    tier: 1,
  },
  codeProjects: {
    url: "https://code.claude.com/docs/en/claude-projects",
    title: "Let Claude coordinate ongoing work with Projects",
    tier: 1,
  },
  codeCosts: {
    url: "https://code.claude.com/docs/en/costs",
    title: "Claude Code: manage costs",
    tier: 1,
  },
  codeBestPractices: {
    url: "https://code.claude.com/docs/en/best-practices",
    title: "Claude Code best practices",
    tier: 1,
  },
  codeFeatures: {
    url: "https://code.claude.com/docs/en/features-overview",
    title: "Claude Code features overview",
    tier: 1,
  },
  modsOverview: {
    url: "https://code.claude.com/docs/en/plugins/mods/overview",
    title: "Claude Code mods overview",
    tier: 1,
  },
  coworkAndChat: {
    url: "https://support.claude.com/en/articles/16761823-claude-cowork-and-chat-are-one-claude",
    title: "Claude Cowork and chat are one Claude",
    tier: 1,
  },
  chromeGetStarted: {
    url: "https://support.claude.com/en/articles/12012173-get-started-with-claude-in-chrome",
    title: "Get started with Claude in Chrome",
    tier: 1,
  },
  duetGetStarted: {
    url: "https://support.claude.com/en/articles/17631495-get-started-with-claude-duet",
    title: "Get started with Claude Duet",
    tier: 1,
  },
  effortSettings: {
    url: "https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings",
    title: "Change the model, effort and thinking settings",
    tier: 1,
  },
  usageLimitBestPractices: {
    url: "https://support.claude.com/en/articles/9797557-usage-limit-best-practices",
    title: "Usage limit best practices",
    tier: 1,
  },
  ultraPlan: {
    url: "https://support.claude.com/en/articles/17728952-what-is-the-ultra-plan",
    title: "What is the Ultra plan",
    tier: 1,
  },
  pricing: {
    url: "https://platform.claude.com/docs/en/about-claude/pricing",
    title: "Claude API pricing",
    tier: 1,
  },
  promptEngineeringOverview: {
    url: "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview",
    title: "Prompt engineering overview",
    tier: 1,
  },
  promptingBestPractices: {
    url: "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices",
    title: "Prompting best practices",
    tier: 1,
  },
  modelAndEffortBlog: {
    url: "https://www.claude.com/blog/claude-model-and-effort-level-in-claude-code",
    title: "Model and effort level in Claude Code",
    tier: 2,
  },
  modelsExplainedBlog: {
    url: "https://claude.com/blog/claude-models-explained-choosing-the-best-model-for-your-use-case",
    title: "Claude models explained",
    tier: 2,
  },
  academyCoworkPermissions: {
    url: "https://academy.claude.com/courses/introduction-to-claude-cowork/permissions-usage-choosing-your-model",
    title: "Best practices for working safely",
    tier: 2,
  },
  academyCoworkContext: {
    url: "https://academy.claude.com/courses/introduction-to-claude-cowork/giving-cowork-context",
    title: "Standing context: Global instructions and projects",
    tier: 2,
  },
  academyEffortTutorial: {
    url: "https://academy.claude.com/tutorials/how-to-select-the-right-effort-setting-for-claude-cowork-and-chat",
    title: "How to select the right effort setting in Claude",
    tier: 2,
  },
  academyDuetTutorial: {
    url: "https://academy.claude.com/tutorials/use-claude-duet",
    title: "Use Claude Duet to proactively handle your everyday tasks",
    tier: 2,
  },
  preflightPolicy: {
    url: "docs/REWRITE-POLICY.md",
    title: "Preflight's own rewrite policy",
    tier: 1,
    author: OWN_AUTHOR,
  },
} as const satisfies Record<string, RuleSource>;
