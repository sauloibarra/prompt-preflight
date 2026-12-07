/**
 * The blind rewrite review (SPEC 6.2).
 *
 * The target is that the rewrite is preferred or equal at least 85% of the
 * time. That number means nothing if the scorer can tell which side is the
 * rewrite, and the first version of this file put the original in A every
 * time and said so at the top. So the side is decided per pair, written to a
 * key the scorer is asked not to open, and the answers are mapped back through
 * the key afterwards.
 *
 * Nothing here calls the API. It is pure text, and `tests/blind-review.test.ts`
 * covers it without spending anything.
 */

export type ReviewPair = {
  prompt: string;
  product: string;
  rewrite: string;
};

export type Side = "A" | "B";

export type Sheet = {
  /** What a person reads and fills in. */
  review: string;
  /** Which side held the rewrite, pair by pair. */
  key: string;
};

const answerLine = "Which would you send? A / B / no difference:";

export function buildSheet(
  pairs: readonly ReviewPair[],
  rewriteSide: (index: number) => Side,
): Sheet {
  const sides = pairs.map((_, index) => rewriteSide(index));

  const sections = pairs.map((pair, index) => {
    const side = sides[index] ?? "B";
    const first = side === "A" ? pair.rewrite : pair.prompt;
    const second = side === "A" ? pair.prompt : pair.rewrite;

    return [
      // The number alone. A heading that repeated the prompt would show which
      // block is the original before the scorer read a word of either.
      `## ${index + 1}`,
      "",
      `Recommended: ${pair.product}`,
      "",
      "**A**",
      "",
      "```",
      first,
      "```",
      "",
      "**B**",
      "",
      "```",
      second,
      "```",
      "",
      answerLine,
      "",
    ].join("\n");
  });

  const review = [
    "# Blind rewrite review",
    "",
    "Twenty prompts. For each one, A and B are the prompt as it was written and",
    "the prompt Preflight rewrote, in an order that changes from pair to pair.",
    "Which is which is in evals/blind-review-key.md. Do not open it until every",
    "line below has an answer.",
    "",
    "Write A, B or `no difference` after each question, then run `npm run score`.",
    "",
    "Target: the rewrite preferred or equal on at least 85% (SPEC 6.2).",
    "",
    sections.join("\n"),
  ].join("\n");

  const key = [
    "# Key for the blind rewrite review",
    "",
    "Written at the same moment as evals/blind-review.md. Reading it first",
    "turns the review into an opinion poll about which side you remember.",
    "",
    ...pairs.map(
      (pair, index) => `${index + 1}. ${sides[index] ?? "B"} is the rewrite. ${pair.prompt}`,
    ),
    "",
  ].join("\n");

  return { review, key };
}

export type Score = {
  pairs: number;
  answered: number;
  /** Answers that chose the rewrite. */
  preferred: number;
  /** Answers that saw no difference. Those count towards the target. */
  equal: number;
  /** Answers that chose the original. */
  original: number;
  /** Preferred plus equal, over the answered ones. Null when none are. */
  percent: number | null;
  problems: string[];
};

const equalWords = ["no difference", "nodifference", "equal", "same", "either", "neither"];

/** What the person wrote after the question, as a side, "equal" or nothing. */
function readAnswer(text: string): Side | "equal" | null {
  const clean = text
    .trim()
    .toLowerCase()
    .replace(/[.,;!]+$/, "");
  if (clean.length === 0 || clean === "-") return null;
  if (equalWords.some((word) => clean.startsWith(word))) return "equal";
  if (clean.startsWith("a")) return "A";
  if (clean.startsWith("b")) return "B";
  return null;
}

/** Which side the key gives for each pair, by its number. */
function readKey(key: string): Map<number, Side> {
  const sides = new Map<number, Side>();
  for (const match of key.matchAll(/^(\d+)\.\s+(A|B) is the rewrite/gm)) {
    const number = Number(match[1]);
    const side = match[2] === "A" ? "A" : "B";
    sides.set(number, side);
  }
  return sides;
}

export function scoreSheet(review: string, key: string): Score {
  const sides = readKey(key);
  const score: Score = {
    pairs: 0,
    answered: 0,
    preferred: 0,
    equal: 0,
    original: 0,
    percent: null,
    problems: [],
  };

  const sections = review.split(/^## /m).slice(1);
  for (const section of sections) {
    const heading = section.split("\n")[0] ?? "";
    const number = Number(/^(\d+)/.exec(heading)?.[1] ?? Number.NaN);
    if (!Number.isInteger(number)) continue;

    score.pairs += 1;

    const written = new RegExp(`${answerLine.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(.*)`).exec(
      section,
    );
    const answer = readAnswer(written?.[1] ?? "");
    if (answer === null) continue;

    const rewriteSide = sides.get(number);
    if (rewriteSide === undefined) {
      score.problems.push(`pair ${number} has an answer but no line in the key`);
      continue;
    }

    score.answered += 1;
    if (answer === "equal") score.equal += 1;
    else if (answer === rewriteSide) score.preferred += 1;
    else score.original += 1;
  }

  if (score.answered > 0) {
    score.percent = ((score.preferred + score.equal) / score.answered) * 100;
  }

  return score;
}
