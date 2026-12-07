import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scoreSheet } from "./blind-review";

/**
 * Reads a filled-in blind review and reports the number SPEC 6.2 asks for.
 * Calls nothing and spends nothing: `npm run score` runs only this file.
 */
function read(path: string): string | null {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

describe("the blind rewrite review", () => {
  it("scores whatever has been filled in", () => {
    const review = read("evals/blind-review.md");
    const key = read("evals/blind-review-key.md");

    if (review === null || key === null) {
      // The report is for a terminal. Nothing in app/ or src/ may log, and a
      // test enforces that; this is neither.
      console.log(
        "\nNo review to score yet. `npm run evals` writes evals/blind-review.md and its key.",
      );
      return;
    }

    const score = scoreSheet(review, key);
    const lines = [
      "",
      `Blind rewrite review: ${score.answered} of ${score.pairs} pairs answered`,
      `  the rewrite preferred: ${score.preferred}`,
      `  no difference:         ${score.equal}`,
      `  the original preferred: ${score.original}`,
    ];

    if (score.percent === null) {
      lines.push(
        "",
        "Nothing is answered yet. Write A, B or `no difference` after each",
        "question in evals/blind-review.md, then run this again.",
      );
    } else {
      lines.push(
        `  preferred or equal:    ${score.percent.toFixed(1)}% against an 85% target`,
        score.percent >= 85 ? "  meets the target" : "  below the target",
      );
    }

    if (score.answered > 0 && score.answered < score.pairs) {
      lines.push("", `${score.pairs - score.answered} pairs are still blank.`);
    }
    for (const problem of score.problems) lines.push(`  problem: ${problem}`);

    console.log(lines.join("\n"));

    // The score is a report, not a gate. A half-filled sheet is normal, and a
    // low score is a finding to act on rather than a broken build.
    expect(score.problems).toEqual([]);
  });
});
