import { decide } from "@/lib/decide";
import type { Classification, Decision } from "@/lib/types";

/**
 * The worked example the page shows before anybody has checked anything
 * (SPEC section 1). It calls no model and costs nothing.
 *
 * The verdict comes from the real rules engine rather than being written out
 * by hand, so the example cannot drift away from what the tool would actually
 * say. Only the rewrite is written here, because writing it is call 2's job.
 */
const exampleClassification: Classification = {
  inputKind: "prompt",
  taskType: "code_change",
  size: "medium",
  touchesRepo: true,
  needsLocalFiles: false,
  needsOutsideService: false,
  needsWebsiteWithoutConnector: false,
  wantsToolingChange: false,
  recurring: "none",
  repeatedProcedure: false,
  reasoningDifficulty: "medium",
  longRunning: false,
  priorAttemptFailed: false,
  correctnessCritical: false,
  ambiguity: "low",
  hasVerifiableCheck: true,
  missing: ["which file", "how to reproduce"],
  assumptions: ["You can run the project locally."],
};

export type Example = {
  prompt: string;
  decision: Decision;
  rewrittenPrompt: string;
  fillIn: string[];
  rewriteNotes: string[];
  assumptions: string[];
};

const rewrittenPrompt = `Fix the login redirect bug in my Next.js app.

The project is at [project path]. The bug: [what happens, and what should happen instead].
Reproduce it with [steps, or the failing test].

Start by finding where the redirect is decided, and tell me what you found before changing anything.
Then make the smallest change that fixes it.

When you are done, run [test command] and show me the command and its output. Do not report it
as fixed until that passes.`;

export const example: Example = {
  prompt: "Fix the login redirect bug in my Next.js app",
  decision: decide(exampleClassification),
  rewrittenPrompt,
  fillIn: ["project path", "what happens, and what should happen instead", "steps, or the failing test", "test command"],
  rewriteNotes: [
    "Asked for the file and the symptom, which the original left out.",
    "Added a check that comes back pass or fail, and asked for the evidence.",
    "Left blanks rather than guessing a file name or a test command.",
  ],
  assumptions: exampleClassification.assumptions,
};
