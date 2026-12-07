import { describe, expect, it } from "vitest";
import { allRules, rulesByKind } from "@rulebook/index";

/** Keeps the counts quoted in CHANGELOG.md honest. */
describe("rulebook size", () => {
  it("is the shape the changelog claims", () => {
    expect({
      product: rulesByKind.product.length,
      model: rulesByKind.model.length,
      effort: rulesByKind.effort.length,
      upgrade: rulesByKind.upgrade.length,
      warning: rulesByKind.warning.length,
      rewrite: rulesByKind.rewrite.length,
      total: allRules.length,
    }).toEqual({
      product: 11,
      model: 8,
      effort: 8,
      upgrade: 8,
      warning: 7,
      rewrite: 21,
      total: 63,
    });
  });
});
