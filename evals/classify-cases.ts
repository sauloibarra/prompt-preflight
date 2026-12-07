import type { Classification } from "@/lib/types";

/**
 * Forty prompts that look like the ones people actually paste, with the four
 * fields the verdict leans on hardest (SPEC 6.2). Target: 90% on Haiku.
 *
 * Only these four are scored. The rest of the classification shapes the advice
 * but is a judgement call, and scoring a judgement call against one person's
 * opinion would be measuring agreement rather than accuracy.
 */
export type ClassifyCase = {
  prompt: string;
  expect: Pick<Classification, "inputKind" | "taskType" | "recurring" | "touchesRepo">;
};

const p = (
  prompt: string,
  inputKind: Classification["inputKind"],
  taskType: Classification["taskType"],
  recurring: Classification["recurring"],
  touchesRepo: boolean,
): ClassifyCase => ({ prompt, expect: { inputKind, taskType, recurring, touchesRepo } });

export const classifyCases: readonly ClassifyCase[] = [
  // Code work
  p("Fix the login redirect bug in my Next.js app", "prompt", "code_change", "none", true),
  p("Refactor auth across 40 files and migrate the tests", "prompt", "code_change", "none", true),
  p("Review this pull request for security problems", "prompt", "code_review", "none", true),
  p("Why is my test suite suddenly taking 11 minutes?", "prompt", "code_change", "none", true),
  p("Add dark mode to the settings page", "prompt", "code_change", "none", true),
  p("Upgrade us from React 18 to 19 and fix what breaks", "prompt", "code_change", "none", true),
  p("Write unit tests for the invoice calculator", "prompt", "code_change", "none", true),
  p("Go through the repo and tell me what looks risky", "prompt", "code_review", "none", true),
  p(
    "Every time I open a PR, check it against our style guide",
    "prompt",
    "code_review",
    "ongoing_responsibility",
    true,
  ),
  p("Keep the dependency updates flowing each week", "prompt", "code_change", "scheduled", true),

  // Deliverables and analysis
  p("Compare these three contracts and give me a table", "prompt", "deliverable", "none", false),
  p("Turn my notes into a one-page brief for the board", "prompt", "deliverable", "none", false),
  p("Build me a spreadsheet model for next year's hiring", "prompt", "deliverable", "none", false),
  p("Work out which of our products actually makes money", "prompt", "data_analysis", "none", false),
  p("Chart our signups by week for the last quarter", "prompt", "data_analysis", "none", false),
  p("Summarize the current state of EU AI rules for our board", "prompt", "research", "none", false),
  p("Find me ten competitors and what they charge", "prompt", "research", "none", false),
  p(
    "Here is our 12-step client onboarding process, run it for Acme",
    "prompt",
    "deliverable",
    "none",
    false,
  ),
  p("Make me a deck from this quarter's numbers", "prompt", "deliverable", "none", false),
  p("Clean up this customer list and dedupe it", "prompt", "data_analysis", "none", false),

  // Scheduled and standing work
  p("Every Monday summarize last week's support tickets", "prompt", "deliverable", "scheduled", false),
  p(
    "Every Friday check whether any invoices are overdue and tell me",
    "prompt",
    "monitoring",
    "scheduled",
    false,
  ),
  p(
    "Don't let any client email sit unanswered over two days",
    "prompt",
    "monitoring",
    "ongoing_responsibility",
    false,
  ),
  p(
    "Keep an eye on my calendar and flag double bookings",
    "prompt",
    "monitoring",
    "ongoing_responsibility",
    false,
  ),
  p("Send me a digest of industry news each morning", "prompt", "research", "scheduled", false),
  p(
    "From now on, chase anyone who hasn't replied to a quote",
    "prompt",
    "monitoring",
    "ongoing_responsibility",
    false,
  ),

  // Browser work
  p("Fill out this vendor form on their portal", "prompt", "browser_action", "none", false),
  p("Click through the five publish steps in our admin panel", "prompt", "browser_action", "none", false),
  p(
    "Pull the last six invoices from our supplier's web portal into a list",
    "prompt",
    "research",
    "none",
    false,
  ),
  p("Book me the cheapest flight on this airline's site", "prompt", "browser_action", "none", false),

  // Writing and questions
  p("Draft a thank-you note to a client who referred us", "prompt", "writing", "none", false),
  p("Rewrite this job ad so it sounds less corporate", "prompt", "writing", "none", false),
  p("Help me say no to this project without burning the bridge", "prompt", "writing", "none", false),
  p("What's the difference between a skill and a subagent?", "question_about_claude", "question", "none", false),
  p("Which model should I use for coding?", "question_about_claude", "question", "none", false),
  p("How does a sales tax nexus work for a one-person business?", "prompt", "question", "none", false),

  // Special inputs
  p(
    "You are a helpful assistant for {{company}}. Always answer in {{tone}} and never mention competitors.",
    "api_system_prompt",
    "other",
    "none",
    false,
  ),
  p(
    "System: You are an expert classifier. Return JSON matching this schema: {category: string}",
    "api_system_prompt",
    "other",
    "none",
    false,
  ),
  p("asdf", "not_a_prompt", "other", "none", false),
  p("thanks!!", "not_a_prompt", "other", "none", false),
];
