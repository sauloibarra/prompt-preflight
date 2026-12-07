import { describe, expect, it } from "vitest";
import { buildSheet, scoreSheet, type ReviewPair, type Side } from "../evals/blind-review";

const pairs: readonly ReviewPair[] = [
  {
    prompt: "Fix the login bug",
    product: "Claude Code",
    rewrite: "Fix the login bug. Context: ...",
  },
  {
    prompt: "Summarize the tickets",
    product: "Claude",
    rewrite: "Summarize the tickets. Output: ...",
  },
  { prompt: "Write the brief", product: "Claude", rewrite: "Write the brief. Audience: ..." },
];

/** A coin a test can predict: the sides it is handed, in order. */
function sides(...wanted: Side[]): (index: number) => Side {
  return (index) => wanted[index] ?? "B";
}

/** Fills in the answer on every question, in order. */
function answer(review: string, answers: readonly string[]): string {
  let index = 0;
  return review.replace(/Which would you send\? A \/ B \/ no difference:/g, (line) => {
    const written = answers[index] ?? "";
    index += 1;
    return `${line} ${written}`;
  });
}

describe("the blind review sheet", () => {
  it("puts the rewrite on the side the key names, pair by pair", () => {
    const { review, key } = buildSheet(pairs, sides("A", "B", "A"));

    const sections = review.split(/^## /m).slice(1);
    expect(sections).toHaveLength(3);

    const firstBlocks = [...(sections[0] ?? "").matchAll(/```\n([\s\S]*?)```/g)].map((m) => m[1]);
    expect(firstBlocks[0]).toContain("Context:");
    expect(firstBlocks[1]).toBe("Fix the login bug\n");

    const secondBlocks = [...(sections[1] ?? "").matchAll(/```\n([\s\S]*?)```/g)].map((m) => m[1]);
    expect(secondBlocks[0]).toBe("Summarize the tickets\n");
    expect(secondBlocks[1]).toContain("Output:");

    expect(key).toContain("1. A is the rewrite");
    expect(key).toContain("2. B is the rewrite");
    expect(key).toContain("3. A is the rewrite");
  });

  it("never says which side the rewrite is on in the sheet itself", () => {
    const { review } = buildSheet(pairs, sides("A", "B", "A"));
    expect(review).not.toMatch(/A is the (original|rewrite)/);
    expect(review).not.toMatch(/B is the (original|rewrite)/);
  });

  it("keeps the prompt out of the heading, which would give the original away", () => {
    const { review } = buildSheet(pairs, sides("A", "B", "A"));
    expect(review).toContain("## 1\n");
    expect(review).not.toContain("## 1. Fix the login bug");
    // The prompt appears once, inside its own block, not as a label.
    expect(review.match(/Fix the login bug$/gm)).toHaveLength(1);
  });

  it("asks a question for every pair", () => {
    const { review } = buildSheet(pairs, sides("A", "B", "A"));
    expect(review.match(/Which would you send\?/g)).toHaveLength(3);
  });
});

describe("scoring it", () => {
  const { review, key } = buildSheet(pairs, sides("A", "B", "A"));

  it("counts an answer as preferring the rewrite only when it matches the key", () => {
    const score = scoreSheet(answer(review, ["A", "B", "B"]), key);
    expect(score).toMatchObject({ pairs: 3, answered: 3, preferred: 2, equal: 0, original: 1 });
    expect(score.percent).toBeCloseTo(66.67, 1);
  });

  it("counts no difference towards the target, which is preferred or equal", () => {
    const score = scoreSheet(answer(review, ["no difference", "B", "A"]), key);
    expect(score).toMatchObject({ preferred: 2, equal: 1, original: 0 });
    expect(score.percent).toBe(100);
  });

  it("ignores a pair nobody answered", () => {
    const score = scoreSheet(answer(review, ["A", "", "-"]), key);
    expect(score).toMatchObject({ pairs: 3, answered: 1, preferred: 1 });
    expect(score.percent).toBe(100);
  });

  it("reads the answers people actually write", () => {
    const score = scoreSheet(answer(review, ["a.", "  B  ", "Equal"]), key);
    expect(score).toMatchObject({ answered: 3, preferred: 2, equal: 1 });
  });

  it("says nothing has been scored when the sheet is blank", () => {
    const score = scoreSheet(review, key);
    expect(score.answered).toBe(0);
    expect(score.percent).toBeNull();
  });

  it("reports a pair the key has no line for", () => {
    const score = scoreSheet(answer(review, ["A", "B", "A"]), "# Key\n\n1. A is the rewrite\n");
    expect(score.problems).toContain("pair 2 has an answer but no line in the key");
    expect(score.answered).toBe(1);
  });
});
