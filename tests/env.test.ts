import { describe, expect, it } from "vitest";
import { ConfigError, readModelConfig, type EnvLike } from "@/lib/env";

const full = {
  PREFLIGHT_CLASSIFY_MODEL: "claude-haiku-5-5",
  PREFLIGHT_CLASSIFY_EFFORT: "low",
  PREFLIGHT_REWRITE_MODEL: "claude-haiku-5-5",
  PREFLIGHT_REWRITE_EFFORT: "",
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
