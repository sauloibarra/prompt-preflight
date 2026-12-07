import { describe, expect, it } from "vitest";
import { dailyCap } from "@/lib/budget";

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
