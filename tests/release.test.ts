import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  changelogNamesVersion,
  normalizeSource,
  releaseProblems,
  ruleBlocks,
  rulesChangedWithoutVerification,
  versionIn,
  type ReleaseSnapshot,
} from "./release-guard";

const ruleFile = (why: string, verified: string, comment = "") => `
import type { Rule } from "@/lib/types";

export const productRules: readonly Rule[] = [
  {
    id: "product.claude_code",
    kind: "product",
    when: { touchesRepo: true },
    priority: 50,
    label: "Claude Code",
    // ${comment}
    why: "${why}",
    source: SOURCES.codeOverview,
    lastVerified: "${verified}",
  },
];
`;

const before = ruleFile("Claude Code works in a repository.", "2026-12-06");

describe("the release guard, rule by rule", () => {
  it("finds one block per rule, keyed by id", () => {
    const blocks = ruleBlocks(before);
    expect([...blocks.keys()]).toEqual(["product.claude_code"]);
  });

  it("flags a rule whose claim changed while its date stood still", () => {
    const after = ruleFile("Claude Code works in several repositories.", "2026-12-06");
    expect(rulesChangedWithoutVerification(before, after)).toEqual(["product.claude_code"]);
  });

  it("accepts a rule whose date moved with it", () => {
    const after = ruleFile("Claude Code works in several repositories.", "2027-01-20");
    expect(rulesChangedWithoutVerification(before, after)).toEqual([]);
  });

  it("ignores a reworded comment and a reflow, which change no claim", () => {
    const after = ruleFile(
      "Claude Code works in a repository.",
      "2026-12-06",
      "a new aside",
    ).replace(/\n/g, "\n  ");
    expect(rulesChangedWithoutVerification(before, after)).toEqual([]);
  });

  it("ignores a rule that is new, because the schema already demands a date", () => {
    const after = `${before}\n${ruleFile("Something else.", "2026-12-06").replace("product.claude_code", "product.other")}`;
    expect(rulesChangedWithoutVerification(before, after)).toEqual([]);
  });

  it("keeps braces inside a string out of the block scan", () => {
    const withBraces = ruleFile("A system prompt often has {{variables}} in it.", "2026-12-06");
    expect([...ruleBlocks(withBraces).keys()]).toEqual(["product.claude_code"]);
  });

  it("leaves a top-level object with no id alone", () => {
    const sources = `export const SOURCES = { codeOverview: { url: "https://x", tier: 1 } };`;
    expect(ruleBlocks(sources).size).toBe(0);
  });

  it("collapses whitespace but keeps strings as written", () => {
    expect(normalizeSource(`const a =   "two  spaces";  // note`)).toBe(`const a = "two  spaces";`);
  });

  it("reads the version and finds its changelog heading", () => {
    expect(versionIn(`export const RULEBOOK_VERSION = "1.2.3";`)).toBe("1.2.3");
    expect(changelogNamesVersion("## Rules 1.2.3 — 2027-01-20\n", "1.2.3")).toBe(true);
    expect(changelogNamesVersion("## Rules 1.2.3 — 2027-01-20\n", "1.2.4")).toBe(false);
    expect(changelogNamesVersion("## Rules 1.2.30\n", "1.2.3")).toBe(false);
  });
});

describe("the release guard, over a whole change", () => {
  const base: ReleaseSnapshot = {
    changedRulebookFiles: [],
    baseVersion: "0.1.0",
    headVersion: "0.1.0",
    changelog: "## Rules 0.1.0 — 2026-12-06",
    ruleFiles: [],
  };

  it("says nothing when the rulebook did not change", () => {
    expect(releaseProblems(base)).toEqual([]);
  });

  it("asks for a version bump", () => {
    const problems = releaseProblems({
      ...base,
      changedRulebookFiles: ["rulebook/products.ts"],
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("RULEBOOK_VERSION is still 0.1.0");
  });

  it("asks for a changelog line naming the new version", () => {
    const problems = releaseProblems({
      ...base,
      changedRulebookFiles: ["rulebook/products.ts"],
      headVersion: "0.2.0",
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('CHANGELOG.md has no "## Rules 0.2.0" line');
  });

  it("is satisfied by a bump with its changelog line", () => {
    expect(
      releaseProblems({
        ...base,
        changedRulebookFiles: ["rulebook/products.ts"],
        headVersion: "0.2.0",
        changelog: "## Rules 0.2.0 — 2027-01-20",
      }),
    ).toEqual([]);
  });

  it("names the rule that changed without being re-checked", () => {
    const problems = releaseProblems({
      ...base,
      changedRulebookFiles: ["rulebook/products.ts"],
      headVersion: "0.2.0",
      changelog: "## Rules 0.2.0 — 2027-01-20",
      ruleFiles: [
        {
          path: "rulebook/products.ts",
          before,
          after: ruleFile("Claude Code works in several repositories.", "2026-12-06"),
        },
      ],
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("product.claude_code changed in rulebook/products.ts");
  });
});

/**
 * The same rules applied to this working tree, against the commit this branch
 * grew from. On a branch that leaves `/rulebook` alone there is nothing to
 * check, which is the usual case.
 */
describe("this working tree", () => {
  function git(args: string[]): string | null {
    const run = spawnSync("git", args, { encoding: "utf8" });
    return run.status === 0 ? run.stdout : null;
  }

  function read(path: string): string | null {
    try {
      return readFileSync(path, "utf8");
    } catch {
      return null;
    }
  }

  function baseCommit(): string | null {
    for (const ref of ["origin/main", "main"]) {
      const commit = git(["merge-base", "HEAD", ref])?.trim();
      if (commit !== undefined && commit.length > 0) return commit;
    }
    return null;
  }

  function snapshotAgainst(commit: string): ReleaseSnapshot {
    const changed = (git(["diff", "--name-only", commit, "--", "rulebook"]) ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    return {
      changedRulebookFiles: changed,
      baseVersion: versionIn(git(["show", `${commit}:rulebook/version.ts`]) ?? ""),
      headVersion: versionIn(read("rulebook/version.ts") ?? ""),
      changelog: read("CHANGELOG.md") ?? "",
      ruleFiles: changed
        .filter((path) => path.endsWith(".ts"))
        .map((path) => ({
          path,
          before: git(["show", `${commit}:${path}`]),
          after: read(path) ?? "",
        })),
    };
  }

  const commit = baseCommit();

  // CI fetches the whole history, so a missing base there is a broken workflow
  // rather than a quiet pass. Outside CI, a shallow clone is nobody's fault.
  it("has a commit to compare against in CI", () => {
    if (process.env["CI"] !== "true") return;
    expect(commit).not.toBeNull();
  });

  it("obeys the release rules", () => {
    if (commit === null) return;
    expect(releaseProblems(snapshotAgainst(commit))).toEqual([]);
  });
});
