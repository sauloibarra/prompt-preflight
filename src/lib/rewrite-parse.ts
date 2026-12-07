/**
 * Call 2 answers as plain text: the rewritten prompt, a line of three hyphens,
 * then two to four notes (SPEC 3.2). Parsing happens on the server.
 */

const separator = /^\s*-{3,}\s*$/;
const bracketBlank = /\[([^\]\n]{1,80})\]/g;

export function splitRewrite(text: string): { prompt: string; notes: string[] } {
  const lines = text.split("\n");
  const at = lines.findIndex((line) => separator.test(line));

  if (at < 0) {
    // No separator came back. Keep the whole thing as the rewrite rather than
    // throwing away work, and report no notes.
    return { prompt: text.trim(), notes: [] };
  }

  const notes = lines
    .slice(at + 1)
    .map((line) => line.replace(/^\s*[-*•]\s*/, "").trim())
    .filter((line) => line.length > 0)
    .slice(0, 4);

  return { prompt: lines.slice(0, at).join("\n").trim(), notes };
}

/** The [bracket] blanks, in the order they appear, each listed once. */
export function findBlanks(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(bracketBlank)) {
    const label = match[1]?.trim();
    if (label !== undefined && label.length > 0) found.add(label);
  }
  return [...found];
}

function withoutBlanks(text: string): string {
  return text.replace(bracketBlank, " ");
}

/**
 * Numbering in a list is structure, not a fact the rewrite made up. "1." at the
 * start of a line is not the same kind of thing as "40 files".
 */
function withoutListMarkers(text: string): string {
  return text.replace(/^[ \t]*(?:[-*>#]+[ \t]*)?\d+[.)][ \t]+/gm, "");
}

/**
 * "step 2" points at a step the rewrite itself just wrote. It is a cross
 * reference inside the prompt, not a fact invented about the world.
 *
 * The same goes for a run of them, "steps 4 and 5", and for the rewrite
 * numbering its own output, "numbered 1 to 12". Both turned up in a real eval
 * run and were read as invented numbers, which is the known failure of a
 * screen that reads text rather than understanding it.
 */
function withoutSelfReferences(text: string): string {
  const moreNumbers = /(?:\s*(?:,|and|to|through|-|–)\s*\d+)*/.source;
  return text
    .replace(
      new RegExp(`\\b(step|phase|stage|item|point|option)s?\\s+\\d+${moreNumbers}`, "gi"),
      "$1",
    )
    .replace(new RegExp(`\\bnumbered\\s+\\d+${moreNumbers}`, "gi"), "numbered");
}

function normalizeNumber(value: string): string {
  return value.replace(/[,\s]/g, "");
}

/**
 * Screens a rewrite for specifics the original prompt never gave: a number, a
 * date or something that looks like a file name. Those are supposed to be
 * [bracket] blanks instead, so anything this returns is a rewrite that made
 * something up (SPEC 6.2).
 *
 * This is a screen, not a proof. It reads the text rather than understanding
 * it, so treat a hit as something for a person to look at.
 */
export function findInventedSpecifics(original: string, rewrite: string): string[] {
  const haystack = original.toLowerCase();
  const text = withoutSelfReferences(withoutListMarkers(withoutBlanks(rewrite)));
  const invented = new Set<string>();

  const numbers = (text.match(/\b\d[\d,]*(?:\.\d+)?\b/g) ?? []).filter(
    // A bare zero is almost always a status code or a count of nothing, never
    // a detail somebody could act on wrongly.
    (value) => value !== "0",
  );
  for (const number of numbers) {
    const wanted = normalizeNumber(number);
    const inOriginal = (haystack.match(/\b\d[\d,]*(?:\.\d+)?\b/g) ?? []).some(
      (candidate) => normalizeNumber(candidate) === wanted,
    );
    if (!inOriginal) invented.add(number);
  }

  // Two or more characters each side of the dot, so "e.g" is not read as a file.
  const files = text.match(/\b[\w./-]{2,}\.[A-Za-z]{2,5}\b/g) ?? [];
  for (const file of files) {
    if (!haystack.includes(file.toLowerCase())) invented.add(file);
  }

  // Case-sensitive on purpose. Matching case-insensitively makes every
  // ordinary "may" in a sentence look like an invented month.
  const months =
    text.match(
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/g,
    ) ?? [];
  for (const month of months) {
    if (!haystack.includes(month.toLowerCase())) invented.add(month);
  }

  return [...invented];
}
