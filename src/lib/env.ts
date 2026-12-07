import { dailyCap, worstCaseCostPerCheck } from "./budget";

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

/**
 * The guardrail numbers and the counter store (ADR D7), read as one unit: a
 * route that cannot read them has to refuse rather than run uncapped.
 */
export type LimitConfig = {
  /** Checks one IP may make in an hour (ADR D7.3). */
  checksPerHour: number;
  /** Checks everyone together may make in a day, from the budget (ADR D7.4). */
  dailyCap: number;
  storeUrl: string;
  storeToken: string;
};

export class ConfigError extends Error {}

/** Anything shaped like an environment, so a test can pass a plain object. */
export type EnvLike = Record<string, string | undefined>;

function readRequired(env: EnvLike, key: string, hint: string): string {
  const value = env[key]?.trim();
  if (value === undefined || value === "") {
    throw new ConfigError(`${key} is not set. ${hint}`);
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

function readWholeNumber(env: EnvLike, key: string, fallback: number): number {
  const raw = env[key]?.trim();
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new ConfigError(`${key} is "${raw}". Use a whole number above zero.`);
  }
  return value;
}

/**
 * Deliberately lenient. `dailyCap` turns a missing or nonsense budget into a
 * cap of 0, which closes the tap, so throwing here would reach the same
 * outcome dressed up as a crash.
 */
function readAmount(env: EnvLike, key: string): number {
  const raw = env[key]?.trim();
  return raw === undefined || raw === "" ? Number.NaN : Number(raw);
}

export function readModelConfig(env: EnvLike = process.env): ModelConfig {
  const hint = "Copy .env.example and fill it in.";
  return {
    classifyModel: readRequired(env, "PREFLIGHT_CLASSIFY_MODEL", hint),
    classifyEffort: readEffort(env, "PREFLIGHT_CLASSIFY_EFFORT"),
    rewriteModel: readRequired(env, "PREFLIGHT_REWRITE_MODEL", hint),
    rewriteEffort: readEffort(env, "PREFLIGHT_REWRITE_EFFORT"),
  };
}

export function readLimitConfig(env: EnvLike = process.env): LimitConfig {
  // Vercel injects the store keys when the Upstash resource is connected, so
  // nobody fills these in by hand.
  const hint = "Connect the counter store, then run `vercel env pull`.";

  // The cap is priced from the models actually in use, not from a figure
  // somebody measured once and has to remember to update (security review H2,
  // M4). Read leniently: an id with no price on file makes the cost NaN, which
  // becomes a cap of 0 and stops spending, exactly as a nonsense budget does.
  const costPerCheck = worstCaseCostPerCheck(
    env["PREFLIGHT_CLASSIFY_MODEL"]?.trim() ?? "",
    env["PREFLIGHT_REWRITE_MODEL"]?.trim() ?? "",
  );

  return {
    checksPerHour: readWholeNumber(env, "RATE_LIMIT_CHECKS_PER_HOUR", 10),
    dailyCap: dailyCap(readAmount(env, "MONTHLY_BUDGET_USD"), costPerCheck),
    storeUrl: readRequired(env, "KV_REST_API_URL", hint),
    storeToken: readRequired(env, "KV_REST_API_TOKEN", hint),
  };
}
