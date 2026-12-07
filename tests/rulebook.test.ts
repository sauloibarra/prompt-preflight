import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allRules, meta, rulebook } from "@rulebook/index";
import { RULEBOOK_VERSION } from "@rulebook/version";
import { decidingKinds, rulebookProblems, ruleSchema } from "@/lib/rule-schema";
import { daysSince, formatDate, isStale, staleRules } from "@/lib/freshness";

describe("the rulebook", () => {
  it("has no structural problems", () => {
    expect(rulebookProblems(allRules)).toEqual([]);
  });

  it("matches the rule schema, rule by rule", () => {
    for (const rule of allRules) {
      const parsed = ruleSchema.safeParse(rule);
      expect(parsed.success, `${rule.id}: ${parsed.error?.message ?? ""}`).toBe(true);
    }
  });

  it("gives every rule a unique id", () => {
    const ids = allRules.map((rule) => rule.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("names a source for every rule", () => {
    for (const rule of allRules) {
      expect(rule.source.url.length, rule.id).toBeGreaterThan(0);
      expect(rule.source.title.length, rule.id).toBeGreaterThan(0);
    }
  });

  it("lets only tier 1 decide a verdict", () => {
    for (const kind of decidingKinds) {
      for (const rule of rulebook.byKind[kind]) {
        if (rule.note === true) continue;
        expect(rule.source.tier, `${rule.id} decides, so it must be tier 1`).toBe(1);
      }
    }
  });

  it("points every source at https or at a file in this repo", () => {
    for (const rule of allRules) {
      const url = rule.source.url;
      if (url.startsWith("https://")) continue;
      expect(url.startsWith("/"), `${rule.id}: ${url} should be a repo-relative path`).toBe(false);
      expect(existsSync(url), `${rule.id}: ${url} does not exist in the repo`).toBe(true);
      expect(
        rule.source.author,
        `${rule.id} is not an Anthropic source, so name the author`,
      ).toBeDefined();
    }
  });

  it("never claims a rule was verified in the future", () => {
    const now = new Date();
    for (const rule of allRules) {
      expect(daysSince(rule.lastVerified, now), `${rule.id}`).toBeGreaterThanOrEqual(0);
    }
  });

  it("ships with nothing stale", () => {
    const stale = allRules.filter((rule) => isStale(rule)).map((rule) => rule.id);
    expect(stale).toEqual([]);
  });

  it("marks a rule stale once it passes the window", () => {
    const [rule] = allRules;
    expect(rule).toBeDefined();
    if (rule === undefined) return;
    const longAfter = new Date(Date.parse(`${rule.lastVerified}T00:00:00Z`) + 46 * 86_400_000);
    expect(isStale(rule, longAfter)).toBe(true);
  });

  it("lists the stale rules for the changelog page to name", () => {
    expect(staleRules(allRules)).toEqual([]);
    const [rule] = allRules;
    expect(rule).toBeDefined();
    if (rule === undefined) return;
    const longAfter = new Date(Date.parse(`${rule.lastVerified}T00:00:00Z`) + 46 * 86_400_000);
    expect(staleRules([rule], longAfter)).toEqual([rule]);
  });

  it("writes a verified date the way a person reads it", () => {
    expect(formatDate("2026-12-06")).toBe("6 December 2026");
    expect(formatDate("2027-01-01")).toBe("1 January 2027");
    expect(formatDate("not a date")).toBe("not a date");
  });

  it("reports the version and the date it was verified", () => {
    expect(meta.version).toBe(RULEBOOK_VERSION);
    expect(meta.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(meta.verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("refuses to load a rulebook with a tie between deciding rules", () => {
    const [first, second] = rulebook.byKind.product;
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    if (first === undefined || second === undefined) return;
    const clash = [first, { ...second, priority: first.priority }];
    expect(rulebookProblems(clash).join(" ")).toContain("share priority");
  });

  it("refuses to let a tier 2 source decide a verdict", () => {
    const [first] = rulebook.byKind.product;
    expect(first).toBeDefined();
    if (first === undefined) return;
    const demoted = [{ ...first, source: { ...first.source, tier: 2 as const } }];
    expect(rulebookProblems(demoted).join(" ")).toContain("cannot decide a verdict");
  });
});
