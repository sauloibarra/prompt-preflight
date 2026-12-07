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
  MEASURED_COST_PER_CHECK_USD: "0.00078",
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
      dailyCap: 6_203,
      storeUrl: "https://store.test",
      storeToken: "not-a-real-token",
    });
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
    expect(readLimitConfig({ ...limits, MEASURED_COST_PER_CHECK_USD: "free" }).dailyCap).toBe(0);
  });

  it("refuses to start without the counter store, rather than running uncapped", () => {
    expect(() => readLimitConfig({ ...limits, KV_REST_API_URL: undefined })).toThrow(
      /KV_REST_API_URL is not set/,
    );
    expect(() => readLimitConfig({ ...limits, KV_REST_API_TOKEN: "" })).toThrow(ConfigError);
  });
});
