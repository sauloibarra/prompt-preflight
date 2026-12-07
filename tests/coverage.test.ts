import { describe, expect, it } from "vitest";
import { fixtures } from "../fixtures/index";
import { decide, rewriteRulesFor } from "@/lib/decide";
import { allRules } from "@rulebook/index";
import { citedRuleIds } from "./helpers";

/**
 * SPEC 6.1: every rule must be hit by at least one fixture. A rule nobody can
 * reach is advice that will never be given and will never be caught when it
 * goes out of date, so an unreachable rule fails the build.
 */
describe("fixture coverage", () => {
  const verdictKinds = ["product", "model", "effort", "upgrade", "warning"];

  const cited = new Set<string>();
  const rewritten = new Set<string>();
  for (const fixture of fixtures) {
    const decision = decide(fixture.classification);
    for (const id of citedRuleIds(decision)) cited.add(id);
    for (const rule of rewriteRulesFor(fixture.classification, decision.product?.label ?? null)) {
      rewritten.add(rule.id);
    }
  }

  it("reaches every product, model, effort, upgrade and warning rule", () => {
    const missing = allRules
      .filter((rule) => verdictKinds.includes(rule.kind) && !cited.has(rule.id))
      .map((rule) => rule.id);
    expect(missing).toEqual([]);
  });

  it("reaches every rewrite rule", () => {
    const missing = allRules
      .filter((rule) => rule.kind === "rewrite" && !rewritten.has(rule.id))
      .map((rule) => rule.id);
    expect(missing).toEqual([]);
  });

  it("cites no rule that is not in the rulebook", () => {
    const known = new Set(allRules.map((rule) => rule.id));
    for (const id of cited) expect(known.has(id), `${id} is cited but not in the rulebook`).toBe(true);
  });

  it("sends a rewrite only the shared rules and the ones for its own product", () => {
    for (const fixture of fixtures) {
      const decision = decide(fixture.classification);
      const product = decision.product?.label ?? null;
      for (const rule of rewriteRulesFor(fixture.classification, product)) {
        const scoped = rule.when.product;
        if (scoped === undefined) continue;
        const allowed =
          typeof scoped === "object" && scoped !== null && "oneOf" in scoped
            ? scoped.oneOf.includes(product as string)
            : scoped === product;
        expect(allowed, `${rule.id} reached a rewrite for ${String(product)}`).toBe(true);
      }
    }
  });
});
