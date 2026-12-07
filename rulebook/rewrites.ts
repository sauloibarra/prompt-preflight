import type { Rule } from "@/lib/types";
import { PRODUCT } from "./names";
import { SOURCES } from "./sources";

/**
 * Rules for model call 2. It receives the shared rules plus the rules for the
 * decided product only (SPEC section 5), so a rewrite for Claude Code never
 * carries Duet's advice.
 *
 * These rules do not appear in the verdict. `priority` orders them in the
 * prompt rather than selecting a winner.
 */
export const rewriteRules: readonly Rule[] = [
  // --- Shared ---------------------------------------------------------------
  {
    id: "rewrite.shared.keep_intent",
    kind: "rewrite",
    when: {},
    priority: 100,
    label: "Keep the intent and voice",
    why: "Say what the user meant in a register they would recognise. Never add a requirement they did not ask for.",
    source: SOURCES.preflightPolicy,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.shared.no_invented_facts",
    kind: "rewrite",
    when: {},
    priority: 95,
    label: "Never invent a fact",
    why: "No file name, number, date or name that was not in the original. Leave a [bracket] blank instead.",
    source: SOURCES.preflightPolicy,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.shared.state_format",
    kind: "rewrite",
    when: {},
    priority: 90,
    label: "Say what the output should look like",
    why: "State the shape of the result: a file, a table, a diff, a short answer, a count.",
    source: SOURCES.preflightPolicy,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.shared.be_specific",
    kind: "rewrite",
    when: {},
    priority: 85,
    label: "Be specific",
    why: "Clear, detailed instructions avoid a vague query that needs a clarifying question, and usually save a round of corrections later.",
    source: SOURCES.usageLimitBestPractices,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.shared.context_up_front",
    kind: "rewrite",
    when: {},
    priority: 80,
    label: "Put the context up front",
    why: "Include the background Claude needs in the first message, which reduces the back-and-forth the work takes.",
    source: SOURCES.usageLimitBestPractices,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.shared.batch_related",
    kind: "rewrite",
    when: {},
    priority: 75,
    label: "Group related questions",
    why: "Related requests belong in a single message rather than one at a time.",
    source: SOURCES.usageLimitBestPractices,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.shared.no_pressure_words",
    kind: "rewrite",
    when: {},
    priority: 70,
    label: "Drop the pressure words",
    why: "Adding IMPORTANT probably will not fix it, and phrases like 'think step by step' are ordinary prompt text rather than keywords.",
    source: SOURCES.codeBestPractices,
    lastVerified: "2026-12-06",
  },

  // --- Claude Code ----------------------------------------------------------
  {
    id: "rewrite.code.name_files",
    kind: "rewrite",
    when: { product: { oneOf: [PRODUCT.claudeCode, PRODUCT.claudeCodeProjects] } },
    priority: 60,
    label: "Name the file and the symptom",
    why: "Name the file, describe the symptom, and point at the area to look in rather than describing it from memory.",
    source: SOURCES.codeBestPractices,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.code.verifiable_check",
    kind: "rewrite",
    when: { product: { oneOf: [PRODUCT.claudeCode, PRODUCT.claudeCodeProjects] } },
    priority: 58,
    label: "Give it a check that comes back pass or fail",
    why: "Give Claude something it can run that comes back pass or fail, and ask for the evidence: the command it ran and its output.",
    source: SOURCES.codeBestPractices,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.code.follow_example",
    kind: "rewrite",
    when: { product: { oneOf: [PRODUCT.claudeCode, PRODUCT.claudeCodeProjects] } },
    priority: 56,
    label: "Point at a pattern to follow",
    why: "Name an existing file whose pattern to follow, and hand the material over rather than describing it.",
    source: SOURCES.codeBestPractices,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.code.interview_first",
    kind: "rewrite",
    when: {
      product: { oneOf: [PRODUCT.claudeCode, PRODUCT.claudeCodeProjects] },
      ambiguity: { atLeast: "medium" },
    },
    priority: 54,
    label: "Have it interview you first",
    why: "For an underspecified build, ask Claude to interview you until it could write the spec, then write the spec down and build from a fresh session.",
    source: SOURCES.codeBestPractices,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.code.one_task_per_session",
    kind: "rewrite",
    when: { product: { oneOf: [PRODUCT.claudeCode, PRODUCT.claudeCodeProjects] } },
    priority: 52,
    label: "One task per session",
    why: "Unrelated tasks belong in separate sessions, because a session holding three of them re-reads all three on every later turn.",
    source: SOURCES.codeBestPractices,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.code.review_say_what_to_skip",
    kind: "rewrite",
    when: {
      product: { oneOf: [PRODUCT.claudeCode, PRODUCT.claudeCodeProjects] },
      taskType: "code_review",
    },
    priority: 50,
    label: "Say what the review should skip",
    why: "A reviewer that is asked to find problems will always find something, so name what to leave alone.",
    source: SOURCES.codeBestPractices,
    lastVerified: "2026-12-06",
  },

  // --- Claude, as a multi-step task ----------------------------------------
  {
    id: "rewrite.task.describe_the_outcome",
    kind: "rewrite",
    when: { product: PRODUCT.claudeTask },
    priority: 40,
    label: "Describe the finished thing",
    why: "Describe the outcome you want and Claude works through the steps on its own, handing it back as a file you can edit.",
    source: SOURCES.coworkAndChat,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.task.name_the_folder",
    kind: "rewrite",
    when: { product: PRODUCT.claudeTask, needsLocalFiles: true },
    priority: 38,
    label: "Name the folder it should work from",
    why: "In Claude Desktop you give Claude access to a folder, so say which one the work comes from and where the result should land.",
    source: SOURCES.coworkAndChat,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.task.draft_only",
    kind: "rewrite",
    when: { product: PRODUCT.claudeTask, recurring: { atLeast: "scheduled" } },
    priority: 36,
    label: "Say draft only",
    why: "Have it draft for your review rather than send on your behalf, at least until you are confident it runs the way you need.",
    source: SOURCES.academyCoworkPermissions,
    lastVerified: "2026-12-06",
  },

  // --- Claude in Chrome -----------------------------------------------------
  {
    id: "rewrite.chrome.steps_in_order",
    kind: "rewrite",
    when: { product: PRODUCT.claudeInChrome },
    priority: 30,
    label: "List the steps in order and name the site",
    why: "Work that acts outside the conversation needs the steps in the order they happen and the target named.",
    source: SOURCES.preflightPolicy,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.chrome.where_to_stop",
    kind: "rewrite",
    when: { product: PRODUCT.claudeInChrome },
    priority: 28,
    label: "Say where to stop and ask",
    why: "Name the step Claude should not take on its own, such as submitting the form or paying.",
    source: SOURCES.preflightPolicy,
    lastVerified: "2026-12-06",
  },

  // --- Claude Duet ----------------------------------------------------------
  {
    id: "rewrite.duet.standing_responsibility",
    kind: "rewrite",
    when: { product: PRODUCT.claudeDuet },
    priority: 20,
    label: "Hand over the whole responsibility",
    why: "Rather than a single task, give Duet the responsibility, with the threshold in plain words: nobody waits more than two days for a reply.",
    source: SOURCES.academyDuetTutorial,
    lastVerified: "2026-12-06",
  },
  {
    id: "rewrite.duet.bring_it_to_me",
    kind: "rewrite",
    when: { product: PRODUCT.claudeDuet },
    priority: 18,
    label: "Say what comes back for approval",
    why: "Say what Duet should bring you rather than do: draft the replies and bring them to me to send.",
    source: SOURCES.academyDuetTutorial,
    lastVerified: "2026-12-06",
  },

  // --- Claude, as a chat ----------------------------------------------------
  {
    id: "rewrite.chat.one_clear_question",
    kind: "rewrite",
    when: { product: PRODUCT.claudeChat },
    priority: 10,
    label: "Ask one clear question",
    why: "Give the context and the audience, then ask the question plainly, so the answer does not need a round of clarification.",
    source: SOURCES.usageLimitBestPractices,
    lastVerified: "2026-12-06",
  },
];
