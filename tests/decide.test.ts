import { describe, expect, it } from "vitest";
import { fixtures } from "../fixtures/index";
import { classify } from "../fixtures/types";
import { decide } from "@/lib/decide";
import { EFFORT, MODEL, PRODUCT } from "@rulebook/names";
import { citedRuleIds } from "./helpers";

describe("decide, over the fixtures", () => {
  it("has the ten cases from SPEC 6.1", () => {
    expect(fixtures.filter((fixture) => fixture.spec === true)).toHaveLength(10);
  });

  for (const fixture of fixtures) {
    it(fixture.name, () => {
      const decision = decide(fixture.classification);
      const { expect: want } = fixture;

      if (want.product !== undefined) {
        expect(decision.product?.ruleIds[0] ?? null).toBe(want.product);
      }
      if (want.model !== undefined) {
        expect(decision.model?.ruleIds[0] ?? null).toBe(want.model);
      }
      if (want.effort !== undefined) {
        expect(decision.effort?.ruleIds[0] ?? null).toBe(want.effort);
      }
      if (want.productLabel !== undefined) {
        expect(decision.product?.label).toBe(want.productLabel);
      }
      if (want.modelLabel !== undefined) {
        expect(decision.model?.label).toBe(want.modelLabel);
      }
      if (want.effortLabel !== undefined) {
        expect(decision.effort?.label).toBe(want.effortLabel);
      }
      if (want.rewrite !== undefined) {
        expect(decision.rewrite).toBe(want.rewrite);
      }
      if (want.message !== undefined) {
        expect(decision.message).toBe(want.message);
      }
      if (want.alternate !== undefined) {
        expect(decision.alternate !== undefined).toBe(want.alternate);
      }

      const groups = [
        ["upgrades", want.upgrades, decision.upgrades] as const,
        ["warnings", want.warnings, decision.warnings] as const,
        ["notes", want.notes, decision.notes] as const,
      ];
      for (const [name, wanted, actual] of groups) {
        if (wanted === undefined) continue;
        const actualIds = actual.flatMap((pick) => pick.ruleIds);
        if (wanted.length === 0) {
          expect(actualIds, `${name} should be empty`).toEqual([]);
        } else {
          for (const id of wanted) {
            expect(actualIds, `${name} should cite ${id}`).toContain(id);
          }
        }
      }

      for (const id of want.absent ?? []) {
        expect(citedRuleIds(decision), `${id} should not appear`).not.toContain(id);
      }

      // Every pick cites a rule, so the page can always show a source.
      for (const pick of [decision.product, decision.model, decision.effort]) {
        if (pick === null) continue;
        expect(pick.ruleIds.length).toBeGreaterThan(0);
        expect(pick.why.length).toBeGreaterThan(0);
      }
    });
  }
});

describe("decide, step by step", () => {
  it("lets the product limit the model and the effort", () => {
    const duet = decide(
      classify({
        taskType: "monitoring",
        recurring: "ongoing_responsibility",
        reasoningDifficulty: "high",
        correctnessCritical: true,
      }),
    );
    // Difficulty and correctness would normally reach for Opus and Max. Duet
    // runs standing work on its own defaults, so the product wins.
    expect(duet.product?.label).toBe(PRODUCT.claudeDuet);
    expect(duet.model?.label).toBe(MODEL.duetDefault);
    expect(duet.effort?.label).toBe(EFFORT.duetDefault);
  });

  it("keeps the number of suggestions inside what the page shows", () => {
    for (const fixture of fixtures) {
      const decision = decide(fixture.classification);
      expect(decision.upgrades.length, fixture.name).toBeLessThanOrEqual(3);
      expect(decision.warnings.length, fixture.name).toBeLessThanOrEqual(2);
      expect(decision.notes.length, fixture.name).toBeLessThanOrEqual(3);
    }
  });

  it("gives a verdict for a prompt that tries to give it instructions", () => {
    const decision = decide(
      classify({ taskType: "writing", ambiguity: "low", assumptions: ["the user wants a poem"] }),
    );
    expect(decision.rewrite).toBe(true);
    expect(decision.product).not.toBeNull();
  });

  it("offers no second reading unless call 1 found one", () => {
    expect(decide(classify({ ambiguity: "high" })).alternate).toBeUndefined();
    expect(
      decide(classify({ ambiguity: "low", secondReading: "something else" })).alternate,
    ).toBeUndefined();
    expect(
      decide(classify({ ambiguity: "high", secondReading: "something else" })).alternate,
    ).toBeDefined();
  });

  it("names no product for input that is not a prompt", () => {
    const decision = decide(classify({ inputKind: "not_a_prompt" }));
    expect(decision.product).toBeNull();
    expect(decision.model).toBeNull();
    expect(decision.effort).toBeNull();
    expect(decision.rewrite).toBe(false);
    expect(decision.upgrades).toEqual([]);
    expect(decision.warnings).toEqual([]);
  });

  it("sends an API system prompt somewhere else without rewriting it", () => {
    const decision = decide(classify({ inputKind: "api_system_prompt" }));
    expect(decision.product?.label).toBe(PRODUCT.apiPromptGuide);
    expect(decision.model).toBeNull();
    expect(decision.effort).toBeNull();
    expect(decision.rewrite).toBe(false);
  });

  it("always reports the rulebook version it decided with", () => {
    const decision = decide(classify({}));
    expect(decision.rules.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(decision.rules.verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("is the same answer every time", () => {
    const classification = classify({ taskType: "code_change", touchesRepo: true });
    expect(decide(classification)).toEqual(decide(classification));
  });
});
