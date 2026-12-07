import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import type { LimitConfig } from "./env";

/**
 * What a request may do (ADR D7). One value, so the route turns it into a
 * message and a status in one place.
 */
export type LimitVerdict = "allowed" | "hourly" | "daily" | "unavailable";

/**
 * The two counters a verdict rests on, injected so the order of the checks can
 * be tested without a store.
 */
export type Counters = {
  /** False once this IP has spent its hour's allowance. */
  allowIp: (ip: string) => Promise<boolean>;
  /** False once everyone together has spent the day's cap. */
  allowToday: () => Promise<boolean>;
};

/**
 * The IPs this instance has already refused. A flood then costs one round trip
 * rather than one per request. It only ever holds a refusal, so it cannot let a
 * blocked IP through. Module scope on purpose: Fluid Compute reuses an instance
 * across requests.
 */
const refused = new Map<string, number>();

export function createCounters(config: LimitConfig): Counters {
  const redis = new Redis({ url: config.storeUrl, token: config.storeToken });

  const perIp = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(config.checksPerHour, "1 h"),
    prefix: "preflight:ip",
    // Counters only. Upstash's analytics keeps a per-identifier history, which
    // ADR D8 rules out.
    analytics: false,
    ephemeralCache: refused,
    // No `timeout`. That option lets a request through when the store is slow,
    // which is the opposite of the choice verdictFor makes below.
  });

  const perDay = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(config.dailyCap, "1 d"),
    prefix: "preflight:day",
    analytics: false,
  });

  return {
    allowIp: async (ip) => (await perIp.limit(ip)).success,
    // One key for everybody. The budget is global, which is the reason this
    // lives in app code rather than in Vercel's per-region counters (ADR D7.3).
    allowToday: async () => (await perDay.limit("everyone")).success,
  };
}

export async function verdictFor(
  config: LimitConfig,
  counters: Counters,
  ip: string,
): Promise<LimitVerdict> {
  // A cap of 0 means a missing or nonsense budget (ADR D7.4). Nothing passes,
  // and no counter is touched, so no limiter is ever built with a limit of 0.
  if (config.dailyCap <= 0) return "daily";

  try {
    // Per-IP first. A flood the shield turns away must not spend the day's
    // budget and lock everyone else out.
    if (!(await counters.allowIp(ip))) return "hourly";
    if (!(await counters.allowToday())) return "daily";
    return "allowed";
  } catch {
    // The store is unreachable, so the spend cannot be counted. budget.ts
    // already set the precedent: when the budget machinery cannot be trusted,
    // stop spending rather than spend without a limit.
    return "unavailable";
  }
}
