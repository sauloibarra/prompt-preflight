import { describe, expect, it } from "vitest";
import { ConfigError, readLimitConfig, readModelConfig, type EnvLike } from "@/lib/env";

const full = {
  PREFLIGHT_CLASSIFY_MODEL: "claude-haiku-5-5",
  PREFLIGHT_CLASSIFY_EFFORT: "low",
  PREFLIGHT_REWRITE_MODEL: "claude-haiku-5-5",
  PREFLIGHT_REWRITE_EFFORT: "",
} satisfies EnvLike;

const limits = {
  RATE_LIMIT_CHECKS_PER_HOUR: "10",
  MONTHLY_BUDGET_USD: "150",
  // The cap is priced from these, so they belong in the limits fixture too
  // (security review H2).
  PREFLIGHT_CLASSIFY_MODEL: "claude-haiku-5-5",
  PREFLIGHT_REWRITE_MODEL: "claude-haiku-5-5",
  KV_REST_API_URL: "https://store.test",
  KV_REST_API_TOKEN: "not-a-real-token",
} satisfies EnvLike;

describe("readModelConfig", () => {
  it("reads the model ids and efforts from the environment", () => {
    expect(readModelConfig(full)).toEqual({
      classifyModel: "claude-haiku-5-5",
      classifyEffort: "low",
      rewriteModel: "claude-haiku-5-5",
      rewriteEffort: undefined,
    });
  });

  it("treats an empty effort as leaving the model's default alone", () => {
    expect(readModelConfig(full).rewriteEffort).toBeUndefined();
  });

  it("refuses to start without a model id, rather than guessing one", () => {
    expect(() => readModelConfig({ ...full, PREFLIGHT_CLASSIFY_MODEL: "" })).toThrow(ConfigError);
    expect(() => readModelConfig({ ...full, PREFLIGHT_REWRITE_MODEL: undefined })).toThrow(
      /PREFLIGHT_REWRITE_MODEL is not set/,
    );
  });

  it("refuses an effort value the API does not accept", () => {
    expect(() => readModelConfig({ ...full, PREFLIGHT_CLASSIFY_EFFORT: "ultra" })).toThrow(
      /low, medium, high, xhigh, max/,
    );
  });
});

describe("readLimitConfig", () => {
  it("reads the guardrail numbers and the store from the environment", () => {
    expect(readLimitConfig(limits)).toEqual({
      checksPerHour: 10,
      // Priced from the worst case a check can reach on Haiku, not from an
      // average (security review H2). $150 a month buys 604 checks a day.
      dailyCap: 604,
      storeUrl: "https://store.test",
      storeToken: "not-a-real-token",
    });
  });

  it("re-prices the cap when the rewrite moves to a dearer model", () => {
    // ADR D6 plans exactly this move if the evals ask for it. The cap has to
    // follow it down on its own (security review M4).
    const onSonnet = readLimitConfig({
      ...limits,
      PREFLIGHT_REWRITE_MODEL: "claude-sonnet-5-5",
    }).dailyCap;

    expect(onSonnet).toBeLessThan(readLimitConfig(limits).dailyCap);
    expect(onSonnet).toBeGreaterThan(0);
  });

  it("falls back to ten checks an hour, the default in ADR D7.3", () => {
    expect(readLimitConfig({ ...limits, RATE_LIMIT_CHECKS_PER_HOUR: undefined }).checksPerHour).toBe(
      10,
    );
  });

  it("refuses an hourly limit that is not a whole number above zero", () => {
    expect(() => readLimitConfig({ ...limits, RATE_LIMIT_CHECKS_PER_HOUR: "lots" })).toThrow(
      ConfigError,
    );
    expect(() => readLimitConfig({ ...limits, RATE_LIMIT_CHECKS_PER_HOUR: "0" })).toThrow(
      /whole number above zero/,
    );
    expect(() => readLimitConfig({ ...limits, RATE_LIMIT_CHECKS_PER_HOUR: "2.5" })).toThrow(
      ConfigError,
    );
  });

  it("closes the tap when the budget is missing or nonsense, rather than crashing", () => {
    expect(readLimitConfig({ ...limits, MONTHLY_BUDGET_USD: undefined }).dailyCap).toBe(0);
    expect(readLimitConfig({ ...limits, MONTHLY_BUDGET_USD: "" }).dailyCap).toBe(0);
    expect(readLimitConfig({ ...limits, MONTHLY_BUDGET_USD: "free" }).dailyCap).toBe(0);
  });

  it("closes the tap on a model it cannot price, rather than guessing", () => {
    // An unpriced id means the cap cannot be computed. Stopping is the only
    // safe answer; the alternative is spending against a number nobody knows
    // (security review H2, M4).
    expect(readLimitConfig({ ...limits, PREFLIGHT_REWRITE_MODEL: "claude-next" }).dailyCap).toBe(0);
    expect(readLimitConfig({ ...limits, PREFLIGHT_CLASSIFY_MODEL: undefined }).dailyCap).toBe(0);
  });

  it("refuses to start without the counter store, rather than running uncapped", () => {
    expect(() => readLimitConfig({ ...limits, KV_REST_API_URL: undefined })).toThrow(
      /KV_REST_API_URL is not set/,
    );
    expect(() => readLimitConfig({ ...limits, KV_REST_API_TOKEN: "" })).toThrow(ConfigError);
  });
});
