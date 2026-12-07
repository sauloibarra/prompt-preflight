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
  const text = withoutBlanks(rewrite);
  const invented = new Set<string>();

  const numbers = text.match(/\b\d[\d,]*(?:\.\d+)?\b/g) ?? [];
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

  const months =
    text.match(
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/gi,
    ) ?? [];
  for (const month of months) {
    if (!haystack.includes(month.toLowerCase())) invented.add(month);
  }

  return [...invented];
}
