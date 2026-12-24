import { describe, expect, it } from "vitest";
import { dailyCap, worstCaseCostPerCheck } from "@/lib/budget";
import { estimateCostUsd } from "@/lib/prices";

describe("dailyCap", () => {
  it("is the monthly budget divided by 31 and by the cost of a check", () => {
    expect(dailyCap(150, 0.0015)).toBe(Math.floor(150 / 31 / 0.0015));
    expect(dailyCap(150, 0.0015)).toBe(3225);
  });

  it("falls to a few hundred a day once a check costs ten times as much", () => {
    expect(dailyCap(150, 0.018)).toBe(268);
  });

  it("rounds down rather than up", () => {
    expect(dailyCap(1, 0.3)).toBe(0);
    expect(dailyCap(31, 1)).toBe(1);
    expect(dailyCap(62, 1)).toBe(2);
  });

  it("closes the tap when the numbers are missing or nonsense", () => {
    expect(dailyCap(0, 0.0015)).toBe(0);
    expect(dailyCap(-150, 0.0015)).toBe(0);
    expect(dailyCap(150, 0)).toBe(0);
    expect(dailyCap(150, -1)).toBe(0);
    expect(dailyCap(Number.NaN, 0.0015)).toBe(0);
    expect(dailyCap(150, Number.NaN)).toBe(0);
    expect(dailyCap(Number.POSITIVE_INFINITY, 0.0015)).toBe(0);
  });
});

/**
 * Security review H2. The cap used to divide the budget by an average measured
 * on ordinary prompts. These pin it to the worst case instead, so the stated
 * budget bounds money rather than a request count.
 */
describe("worstCaseCostPerCheck", () => {
  const haiku = "claude-haiku-5-5";

  it("costs more than the average a real check measured", () => {
    // The measurement in ADR D6, which is what the cap used to trust.
    const measured = 0.00078;
    expect(worstCaseCostPerCheck(haiku, haiku)).toBeGreaterThan(measured * 5);
  });

  it("keeps the day's worst-case spend inside the monthly budget", () => {
    const cost = worstCaseCostPerCheck(haiku, haiku);
    const cap = dailyCap(150, cost);

    // The whole point: every check allowed in a day, each as expensive as the
    // code permits, still fits the day's share of the budget.
    expect(cap * cost).toBeLessThanOrEqual(150 / 31);
    expect(cap * cost * 31).toBeLessThanOrEqual(150);
  });

  it("charges for both of call 1's attempts", () => {
    // One try plus one retry on unusable output, which an adversary can force.
    // Call 1 alone must therefore cost more than call 2's single attempt.
    const onlyRewriteIsDear = worstCaseCostPerCheck(haiku, "claude-opus-5-5");
    const onlyClassifyIsDear = worstCaseCostPerCheck("claude-opus-5-5", haiku);
    expect(onlyClassifyIsDear).toBeGreaterThan(onlyRewriteIsDear);
  });

  it("follows the models, so a dearer one shrinks the cap on its own", () => {
    expect(worstCaseCostPerCheck(haiku, "claude-sonnet-5-5")).toBeGreaterThan(
      worstCaseCostPerCheck(haiku, haiku),
    );
    expect(dailyCap(150, worstCaseCostPerCheck(haiku, "claude-sonnet-5-5"))).toBeLessThan(
      dailyCap(150, worstCaseCostPerCheck(haiku, haiku)),
    );
  });

  it("refuses to price a model it has no price for", () => {
    expect(worstCaseCostPerCheck(haiku, "claude-next")).toBeNaN();
    expect(worstCaseCostPerCheck("", haiku)).toBeNaN();
    // And a cap built on that stops spending.
    expect(dailyCap(150, worstCaseCostPerCheck(haiku, "claude-next"))).toBe(0);
  });
});

describe("the price table", () => {
  const usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 1_000_000, cacheWriteTokens: 0 };

  it("prices the current models, so moving to one does not close the site", () => {
    // A model with no price makes the daily cap 0.
    for (const model of ["claude-haiku-5-5", "claude-sonnet-5-6", "claude-opus-5-6"]) {
      expect(dailyCap(150, worstCaseCostPerCheck(model, model)), model).toBeGreaterThan(0);
    }
  });

  it("charges each model its own cache read price", () => {
    expect(estimateCostUsd("claude-haiku-5-5", usage)).toBeCloseTo(0.01);
    expect(estimateCostUsd("claude-sonnet-5-6", usage)).toBeCloseTo(0.1);
    expect(estimateCostUsd("claude-opus-5-6", usage)).toBeCloseTo(0.2);
  });
});
