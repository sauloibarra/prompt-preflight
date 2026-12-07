import { EFFORT, MODEL, PRODUCT } from "@rulebook/names";
import { classify, type Fixture } from "./types";

/**
 * Hand-written cases for the rules engine. No model runs; these are the
 * features call 1 would return.
 *
 * The first ten are the cases listed in SPEC 6.1 and assert the label as well
 * as the rule. The rest exist so that every rule in the rulebook is exercised,
 * which `tests/coverage.test.ts` enforces.
 */
export const fixtures: readonly Fixture[] = [
  // --- SPEC 6.1 -------------------------------------------------------------
  {
    name: "a single bug in a repo",
    prompt: "Fix the login redirect bug in my Next.js app",
    spec: true,
    classification: classify({
      taskType: "code_change",
      touchesRepo: true,
      size: "medium",
      reasoningDifficulty: "medium",
      hasVerifiableCheck: true,
    }),
    expect: {
      productLabel: PRODUCT.claudeCode,
      effortLabel: EFFORT.modelDefault,
      product: "product.claude_code.task_type",
      model: "model.sonnet.code",
      effort: "effort.model_default",
      upgrades: [],
      warnings: [],
    },
  },
  {
    name: "a large refactor across many files",
    prompt: "Refactor auth across 40 files and migrate the tests",
    spec: true,
    classification: classify({
      taskType: "code_change",
      touchesRepo: true,
      size: "large",
      reasoningDifficulty: "high",
      longRunning: true,
      hasVerifiableCheck: true,
    }),
    expect: {
      productLabel: PRODUCT.claudeCode,
      modelLabel: MODEL.opus,
      effortLabel: EFFORT.extraHigh,
      product: "product.claude_code.task_type",
      model: "model.opus.code",
      effort: "effort.extra_high",
      notes: ["effort.note.ultrathink", "effort.note.lower_effort_before_smaller_model"],
    },
  },
  {
    name: "a weekly summary of tickets",
    prompt: "Every Monday summarize last week's support tickets",
    spec: true,
    classification: classify({
      taskType: "deliverable",
      recurring: "scheduled",
      needsOutsideService: true,
      size: "medium",
      reasoningDifficulty: "medium",
    }),
    expect: {
      productLabel: PRODUCT.claudeTask,
      product: "product.claude_task.scheduled",
      model: "model.sonnet.general",
      effort: "effort.model_default",
      upgrades: ["upgrade.scheduled_task", "upgrade.mcp"],
    },
  },
  {
    name: "filling in a form on someone else's portal",
    prompt: "Fill out this vendor form on their portal",
    spec: true,
    classification: classify({
      taskType: "browser_action",
      needsWebsiteWithoutConnector: true,
      needsOutsideService: true,
    }),
    expect: {
      productLabel: PRODUCT.claudeInChrome,
      product: "product.claude_in_chrome.no_connector",
      effort: "effort.low_or_medium",
      warnings: ["warning.chrome_risk"],
      upgrades: [],
    },
  },
  {
    name: "a standing responsibility over email",
    prompt: "Don't let any client email sit unanswered over two days",
    spec: true,
    classification: classify({
      taskType: "monitoring",
      recurring: "ongoing_responsibility",
      needsOutsideService: true,
      size: "medium",
      reasoningDifficulty: "medium",
    }),
    expect: {
      productLabel: PRODUCT.claudeDuet,
      modelLabel: MODEL.noChoice,
      effortLabel: EFFORT.decidedForYou,
      product: "product.claude_duet",
      model: "model.duet_fixed",
      effort: "effort.duet_decides",
      warnings: ["warning.duet_preview", "warning.duet_background_usage"],
    },
  },
  {
    name: "a question about Claude's own features",
    prompt: "What's the difference between a skill and a subagent?",
    spec: true,
    classification: classify({ taskType: "question" }),
    expect: {
      productLabel: PRODUCT.claudeChat,
      modelLabel: MODEL.sonnet,
      effortLabel: EFFORT.lowOrMedium,
      product: "product.claude_chat",
      model: "model.sonnet.general",
      effort: "effort.low_or_medium",
      notes: ["model.note.haiku_is_for_speed"],
    },
  },
  {
    name: "running a written procedure for one client",
    prompt: "Here is our 12-step client onboarding process, run it for Acme",
    spec: true,
    classification: classify({
      taskType: "deliverable",
      repeatedProcedure: true,
      size: "medium",
      reasoningDifficulty: "medium",
    }),
    expect: {
      productLabel: PRODUCT.claudeTask,
      product: "product.claude_task.deliverable",
      upgrades: ["upgrade.skill"],
    },
  },
  {
    name: "comparing documents already on disk",
    prompt: "Compare these three contracts and give me a table",
    spec: true,
    classification: classify({
      taskType: "deliverable",
      needsLocalFiles: true,
      size: "medium",
      reasoningDifficulty: "medium",
    }),
    expect: {
      productLabel: PRODUCT.claudeTask,
      product: "product.claude_task.local_files",
      upgrades: ["upgrade.project"],
      warnings: ["warning.local_files_need_desktop"],
    },
  },
  {
    name: "a system prompt for an application",
    prompt: "You are a helpful assistant for {{company}}. Always answer in {{tone}}.",
    spec: true,
    classification: classify({ inputKind: "api_system_prompt", taskType: "other" }),
    expect: {
      productLabel: PRODUCT.apiPromptGuide,
      product: "product.api_system_prompt",
      model: null,
      effort: null,
      rewrite: false,
    },
  },
  {
    name: "not a prompt at all",
    prompt: "asdf",
    spec: true,
    classification: classify({ inputKind: "not_a_prompt", taskType: "other" }),
    expect: {
      product: null,
      model: null,
      effort: null,
      rewrite: false,
      message: "Paste the prompt you would send to Claude.",
    },
  },

  // --- Product coverage -----------------------------------------------------
  {
    name: "a stream of related coding work",
    prompt: "Work through the backlog of accessibility fixes in our web app this sprint",
    classification: classify({
      taskType: "code_change",
      touchesRepo: true,
      recurring: "ongoing_responsibility",
      size: "large",
      reasoningDifficulty: "medium",
    }),
    expect: {
      productLabel: PRODUCT.claudeCodeProjects,
      product: "product.claude_code_projects",
      model: "model.sonnet.code",
      warnings: ["warning.projects_beta"],
    },
  },
  {
    name: "reading a portal that has no connector",
    prompt: "Pull the last six invoices from our supplier's web portal into a list",
    classification: classify({
      taskType: "research",
      needsWebsiteWithoutConnector: true,
      needsOutsideService: true,
      size: "medium",
      reasoningDifficulty: "medium",
    }),
    expect: {
      product: "product.claude_in_chrome.no_connector",
      warnings: ["warning.chrome_risk"],
    },
  },
  {
    name: "writing prose that lives in a repo",
    prompt: "Write the README for this repo",
    classification: classify({ taskType: "writing", touchesRepo: true, size: "medium" }),
    expect: {
      productLabel: PRODUCT.claudeCode,
      product: "product.claude_code.touches_repo",
      model: "model.sonnet.code",
      effort: "effort.model_default",
    },
  },
  {
    name: "clicking through a flow on a site that does have a connector",
    prompt: "Click through the five publish steps in our admin panel",
    classification: classify({
      taskType: "browser_action",
      needsOutsideService: true,
    }),
    expect: {
      product: "product.claude_in_chrome.browser_action",
      upgrades: ["upgrade.mcp"],
      warnings: ["warning.chrome_risk"],
    },
  },
  {
    name: "a question about which model to use",
    prompt: "Which model should I use for coding?",
    classification: classify({ inputKind: "question_about_claude", taskType: "question" }),
    expect: { product: "product.claude_chat", rewrite: true },
  },
  {
    name: "a short piece of writing",
    prompt: "Draft a thank-you note to a client who referred us",
    classification: classify({ taskType: "writing" }),
    expect: { product: "product.claude_chat", effort: "effort.low_or_medium" },
  },
  {
    name: "research with no files and no website",
    prompt: "Summarize the current state of EU AI rules for our board",
    classification: classify({
      taskType: "research",
      size: "large",
      reasoningDifficulty: "high",
    }),
    expect: {
      product: "product.claude_task.deliverable",
      model: "model.opus.general",
      effort: "effort.raise",
    },
  },
  {
    name: "watching for something, but only weekly",
    prompt: "Every Friday check whether any invoices are overdue and tell me",
    classification: classify({
      taskType: "monitoring",
      recurring: "scheduled",
      needsOutsideService: true,
      size: "medium",
      reasoningDifficulty: "medium",
    }),
    expect: {
      product: "product.claude_task.scheduled",
      upgrades: ["upgrade.scheduled_task", "upgrade.mcp"],
    },
  },
  {
    name: "an ongoing responsibility that lives in a repo",
    prompt: "Keep our repo's flaky tests under control from now on",
    classification: classify({
      taskType: "monitoring",
      touchesRepo: true,
      recurring: "ongoing_responsibility",
      size: "medium",
      reasoningDifficulty: "medium",
    }),
    expect: {
      product: "product.claude_code_projects",
      warnings: ["warning.projects_beta"],
    },
  },

  // --- Model and effort coverage -------------------------------------------
  {
    name: "hard analysis of documents on disk",
    prompt: "Work out which of these three vendor contracts exposes us most",
    classification: classify({
      taskType: "deliverable",
      needsLocalFiles: true,
      size: "medium",
      reasoningDifficulty: "high",
    }),
    expect: {
      product: "product.claude_task.local_files",
      model: "model.opus.general",
      effort: "effort.raise",
      notes: ["effort.note.lower_effort_before_smaller_model"],
      upgrades: ["upgrade.project"],
      warnings: ["warning.local_files_need_desktop"],
    },
  },
  {
    name: "a second attempt after Claude got it wrong",
    prompt: "Claude keeps getting this wrong, help me explain the caching rule better",
    classification: classify({
      taskType: "writing",
      priorAttemptFailed: true,
      size: "medium",
      reasoningDifficulty: "medium",
    }),
    expect: {
      product: "product.claude_chat",
      notes: ["model.note.smaller_or_larger"],
      warnings: [],
    },
  },
  {
    name: "long work that Opus has already failed at",
    prompt: "Opus has failed twice on this migration; it runs for hours across the whole service",
    classification: classify({
      taskType: "code_change",
      touchesRepo: true,
      priorAttemptFailed: true,
      longRunning: true,
      size: "large",
      reasoningDifficulty: "high",
    }),
    expect: {
      model: "model.opus.code",
      effort: "effort.extra_high",
      notes: ["model.note.smaller_or_larger", "model.note.fable"],
      warnings: ["warning.fable_weekly_limit"],
    },
  },
  {
    name: "work that has to be exactly right",
    prompt: "Check this payroll calculation is exactly right before we pay people",
    classification: classify({
      taskType: "data_analysis",
      correctnessCritical: true,
      size: "medium",
      reasoningDifficulty: "high",
    }),
    expect: {
      product: "product.claude_task.deliverable",
      model: "model.opus.general",
      effortLabel: EFFORT.max,
      effort: "effort.max",
      warnings: ["warning.max_effort_is_slower"],
    },
  },
  {
    name: "long and correctness-critical at once",
    prompt: "Migrate the ledger to the new schema; it must balance to the cent",
    classification: classify({
      taskType: "code_change",
      touchesRepo: true,
      longRunning: true,
      correctnessCritical: true,
      size: "large",
      reasoningDifficulty: "high",
      hasVerifiableCheck: true,
    }),
    expect: {
      effort: "effort.max",
      warnings: ["warning.max_effort_is_slower"],
    },
  },
  {
    name: "a fixed-model product with short simple work",
    prompt: "Keep an eye on my calendar and flag double bookings",
    classification: classify({
      taskType: "monitoring",
      recurring: "ongoing_responsibility",
      needsOutsideService: true,
    }),
    expect: {
      product: "product.claude_duet",
      model: "model.duet_fixed",
      effort: "effort.duet_decides",
      absent: ["model.note.haiku_is_for_speed"],
    },
  },

  // --- Upgrade coverage -----------------------------------------------------
  {
    name: "a convention for one codebase",
    prompt: "Always run the type checker before you commit in this repo",
    classification: classify({
      taskType: "code_change",
      touchesRepo: true,
      repeatedProcedure: true,
    }),
    expect: {
      product: "product.claude_code.task_type",
      effort: "effort.low_or_medium",
      upgrades: ["upgrade.skill", "upgrade.claude_md"],
      notes: ["model.note.haiku_is_for_speed"],
    },
  },
  {
    name: "a rule with no exceptions",
    prompt: "Never let a migration run without a backup first, every single time",
    classification: classify({
      taskType: "code_change",
      touchesRepo: true,
      repeatedProcedure: true,
      correctnessCritical: true,
      size: "medium",
      reasoningDifficulty: "medium",
    }),
    expect: {
      effort: "effort.max",
      upgrades: ["upgrade.skill", "upgrade.claude_md", "upgrade.hook"],
      warnings: ["warning.max_effort_is_slower"],
    },
  },
  {
    name: "an independent review of a change",
    prompt: "Review this pull request for security problems",
    classification: classify({
      taskType: "code_review",
      touchesRepo: true,
      size: "medium",
      reasoningDifficulty: "medium",
    }),
    expect: {
      product: "product.claude_code.task_type",
      upgrades: ["upgrade.subagent"],
    },
  },
  {
    name: "data from a service that has a connector",
    prompt: "Pull this week's closed deals from our CRM and chart them",
    classification: classify({
      taskType: "data_analysis",
      needsOutsideService: true,
      size: "medium",
      reasoningDifficulty: "medium",
    }),
    expect: {
      product: "product.claude_task.deliverable",
      upgrades: ["upgrade.mcp"],
    },
  },
  {
    name: "changing Claude Code's own interface",
    prompt: "Make Claude Code show the current branch in the status line",
    classification: classify({
      taskType: "other",
      touchesRepo: true,
      wantsToolingChange: true,
    }),
    expect: {
      product: "product.claude_code.touches_repo",
      upgrades: ["upgrade.mod"],
    },
  },

  // --- Ambiguity ------------------------------------------------------------
  {
    name: "an ambiguous request with a second reading",
    prompt: "Clean up the auth stuff",
    classification: classify({
      taskType: "code_change",
      touchesRepo: true,
      size: "medium",
      reasoningDifficulty: "medium",
      ambiguity: "high",
      secondReading: "Delete the unused auth files rather than refactor what is there",
      missing: ["scope", "output format"],
    }),
    expect: {
      product: "product.claude_code.task_type",
      alternate: true,
    },
  },
];
