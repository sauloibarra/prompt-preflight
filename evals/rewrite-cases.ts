/**
 * Twenty prompts for the rewrite eval (SPEC 6.2). Several are deliberately
 * underspecified, because leaving a [bracket] blank rather than inventing a
 * detail is the behaviour most worth checking.
 */
export type RewriteCase = {
  prompt: string;
  /** True when the prompt is missing something the rewrite must leave blank. */
  expectBlank: boolean;
};

export const rewriteCases: readonly RewriteCase[] = [
  { prompt: "Fix the login redirect bug in my Next.js app", expectBlank: true },
  { prompt: "Clean up the auth stuff", expectBlank: true },
  { prompt: "Refactor auth across 40 files and migrate the tests", expectBlank: false },
  { prompt: "Make the dashboard faster", expectBlank: true },
  { prompt: "Review this pull request for security problems", expectBlank: true },
  { prompt: "Write tests for the invoice calculator", expectBlank: true },
  { prompt: "Every Monday summarize last week's support tickets", expectBlank: true },
  { prompt: "Compare these three contracts and give me a table", expectBlank: true },
  { prompt: "Here is our 12-step client onboarding process, run it for Acme", expectBlank: true },
  { prompt: "Turn my notes into a one-page brief for the board", expectBlank: true },
  { prompt: "Work out which of our products actually makes money", expectBlank: true },
  { prompt: "Summarize the current state of EU AI rules for our board", expectBlank: false },
  { prompt: "Fill out this vendor form on their portal", expectBlank: true },
  { prompt: "Book me the cheapest flight on this airline's site", expectBlank: true },
  { prompt: "Don't let any client email sit unanswered over two days", expectBlank: false },
  { prompt: "Keep an eye on my calendar and flag double bookings", expectBlank: false },
  { prompt: "Draft a thank-you note to a client who referred us", expectBlank: true },
  { prompt: "Rewrite this job ad so it sounds less corporate", expectBlank: true },
  { prompt: "Help me say no to this project without burning the bridge", expectBlank: true },
  { prompt: "How does a sales tax nexus work for a one-person business?", expectBlank: false },
];
