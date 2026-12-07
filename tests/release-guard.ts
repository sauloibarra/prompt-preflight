/**
 * The release rules for the rulebook, as code (SPEC section 7, M5; ADR D4).
 *
 * Two things must hold on every change to `/rulebook`:
 *  - a rule whose content changed has a new `lastVerified` date, because the
 *    claim was re-checked against its source;
 *  - the rulebook version moved and `CHANGELOG.md` names the new version.
 *
 * Only `tests/release.test.ts` imports this. It is test-only code: nothing the
 * site serves depends on it.
 *
 * The functions here read rule files as text rather than importing them,
 * because the comparison is against a git revision that is not on disk.
 */

export type RuleFileChange = {
  path: string;
  /** The file at the base revision, or null when the change adds the file. */
  before: string | null;
  after: string;
};

export type ReleaseSnapshot = {
  /** Paths under `rulebook/` that differ from the base revision. */
  changedRulebookFiles: readonly string[];
  baseVersion: string | null;
  headVersion: string | null;
  changelog: string;
  ruleFiles: readonly RuleFileChange[];
};

/**
 * The file with comments gone and whitespace outside strings collapsed, so a
 * reflow or a reworded comment does not read as a changed rule.
 */
export function normalizeSource(source: string): string {
  let out = "";
  let i = 0;

  while (i < source.length) {
    const char = source[i] ?? "";
    const next = source[i + 1] ?? "";

    if (char === '"' || char === "'" || char === "`") {
      const end = endOfString(source, i);
      out += source.slice(i, end);
      i = end;
      continue;
    }

    if (char === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") i += 1;
      out += " ";
      continue;
    }

    if (char === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      i = end === -1 ? source.length : end + 2;
      out += " ";
      continue;
    }

    if (/\s/.test(char)) {
      while (i < source.length && /\s/.test(source[i] ?? "")) i += 1;
      out += " ";
      continue;
    }

    out += char;
    i += 1;
  }

  return out.trim();
}

/** The index just past the string literal that starts at `start`. */
function endOfString(source: string, start: number): number {
  const quote = source[start];
  let i = start + 1;
  while (i < source.length) {
    const char = source[i];
    if (char === "\\") {
      i += 2;
      continue;
    }
    if (char === quote) return i + 1;
    i += 1;
  }
  return source.length;
}

/**
 * One normalized block of text per rule in a rule file, keyed by rule id.
 *
 * Every rule is a top-level object literal in an exported array, and names its
 * id before anything else, so the first `id:` inside a block identifies it. A
 * top-level object with no id, such as the source map, is not a rule and is
 * left out.
 */
export function ruleBlocks(source: string): Map<string, string> {
  const text = normalizeSource(source);
  const blocks = new Map<string, string>();

  let depth = 0;
  let start = -1;
  let i = 0;

  while (i < text.length) {
    const char = text[i] ?? "";

    if (char === '"' || char === "'" || char === "`") {
      i = endOfString(text, i);
      continue;
    }

    if (char === "{") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0 && start !== -1) {
        const block = text.slice(start, i + 1);
        const id = idIn(block);
        if (id !== null) blocks.set(id, block);
        start = -1;
      }
      if (depth < 0) depth = 0;
    }

    i += 1;
  }

  return blocks;
}

function idIn(block: string): string | null {
  return /\bid:\s*"([^"]+)"/.exec(block)?.[1] ?? null;
}

function verifiedIn(block: string): string | null {
  return /\blastVerified:\s*"([^"]+)"/.exec(block)?.[1] ?? null;
}

/**
 * The ids of rules that were edited while their `lastVerified` date stood
 * still. A new rule is not flagged: the rule schema already requires a date.
 */
export function rulesChangedWithoutVerification(before: string, after: string): string[] {
  const was = ruleBlocks(before);
  const now = ruleBlocks(after);
  const offenders: string[] = [];

  for (const [id, block] of now) {
    const previous = was.get(id);
    if (previous === undefined || previous === block) continue;
    if (verifiedIn(previous) === verifiedIn(block)) offenders.push(id);
  }

  return offenders;
}

/** The version `rulebook/version.ts` declares. */
export function versionIn(versionFile: string): string | null {
  return /RULEBOOK_VERSION\s*=\s*"([^"]+)"/.exec(versionFile)?.[1] ?? null;
}

/** Whether `CHANGELOG.md` has a heading for this rulebook version. */
export function changelogNamesVersion(changelog: string, version: string): boolean {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^#+\\s+Rules\\s+${escaped}(\\b|$)`, "m").test(changelog);
}

/** Everything the release rules object to, in plain sentences. */
export function releaseProblems(snapshot: ReleaseSnapshot): string[] {
  if (snapshot.changedRulebookFiles.length === 0) return [];

  const problems: string[] = [];
  const { baseVersion, headVersion } = snapshot;

  if (headVersion === null) {
    problems.push("rulebook/version.ts does not declare RULEBOOK_VERSION");
  } else if (baseVersion !== null && baseVersion === headVersion) {
    problems.push(
      `the rulebook changed but RULEBOOK_VERSION is still ${headVersion}. Bump it (ADR D4).`,
    );
  }

  if (headVersion !== null && !changelogNamesVersion(snapshot.changelog, headVersion)) {
    problems.push(`CHANGELOG.md has no "## Rules ${headVersion}" line for this change (ADR D4).`);
  }

  for (const file of snapshot.ruleFiles) {
    if (file.before === null) continue;
    const offenders = rulesChangedWithoutVerification(file.before, file.after);
    for (const id of offenders) {
      problems.push(
        `${id} changed in ${file.path} without a new lastVerified date. Open the source, confirm the claim, and set lastVerified to today.`,
      );
    }
  }

  return problems;
}
