/**
 * Model ids and effort values come from the environment, never from code
 * (ADR D6), so moving call 2 to a different model is a config change.
 *
 * The five values below are the API's own protocol values for
 * `output_config.effort`. They are not the effort names Preflight shows a
 * person, which live in `rulebook/names.ts` and are a different vocabulary.
 */
const apiEfforts = ["low", "medium", "high", "xhigh", "max"] as const;

export type ApiEffort = (typeof apiEfforts)[number];

export type ModelConfig = {
  classifyModel: string;
  /** Undefined means leave the model's own default alone. */
  classifyEffort: ApiEffort | undefined;
  rewriteModel: string;
  rewriteEffort: ApiEffort | undefined;
};

export class ConfigError extends Error {}

/** Anything shaped like an environment, so a test can pass a plain object. */
export type EnvLike = Record<string, string | undefined>;

function readModel(env: EnvLike, key: string): string {
  const value = env[key]?.trim();
  if (value === undefined || value === "") {
    throw new ConfigError(`${key} is not set. Copy .env.example and fill it in.`);
  }
  return value;
}

function readEffort(env: EnvLike, key: string): ApiEffort | undefined {
  const value = env[key]?.trim();
  if (value === undefined || value === "") return undefined;
  if (!(apiEfforts as readonly string[]).includes(value)) {
    throw new ConfigError(`${key} is "${value}". Use one of ${apiEfforts.join(", ")}.`);
  }
  return value as ApiEffort;
}

export function readModelConfig(env: EnvLike = process.env): ModelConfig {
  return {
    classifyModel: readModel(env, "PREFLIGHT_CLASSIFY_MODEL"),
    classifyEffort: readEffort(env, "PREFLIGHT_CLASSIFY_EFFORT"),
    rewriteModel: readModel(env, "PREFLIGHT_REWRITE_MODEL"),
    rewriteEffort: readEffort(env, "PREFLIGHT_REWRITE_EFFORT"),
  };
}
