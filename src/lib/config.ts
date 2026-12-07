import type { EnvLike } from "./env";

/**
 * The one place the product name lives (ADR D10).
 * Never write the product name anywhere else.
 */
export const productName = process.env["NEXT_PUBLIC_PREFLIGHT_NAME"] ?? "Preflight";

/** The site the header's way out points to, when there is one. */
export type HomeSite = { name: string; url: string };

/**
 * The site this tool is linked from, so a visitor can get back to it in one
 * tap instead of reaching for the back button.
 *
 * There is deliberately no default. This repository is public, so a fork that
 * sets nothing ships no link at all rather than one pointing back at the site
 * this copy was built for. The address is read at build time, which means
 * changing it in the host takes effect on the next deploy, not before.
 *
 * Undefined means render no link. Blank, malformed or non-http values land
 * there too: a header with no way out is a smaller fault than an anchor that
 * goes nowhere or somewhere nobody intended.
 */
export function readHomeSite(env: EnvLike = process.env): HomeSite | undefined {
  const url = env["NEXT_PUBLIC_PREFLIGHT_HOME_URL"]?.trim();
  if (url === undefined || !/^https?:\/\/\S+$/i.test(url)) return undefined;

  const name = env["NEXT_PUBLIC_PREFLIGHT_HOME_NAME"]?.trim();
  return { name: name === undefined || name === "" ? hostOf(url) : name, url };
}

/** A label for a site that gave an address but no name. */
function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Hard input limit in characters (ADR D7.1). */
export const maxPromptChars = 8_000;

/**
 * The ceilings one check cannot exceed (ADR D7.1). They live here, rather than
 * next to the API calls that pass them, because the daily cap is computed from
 * them (security review H2). A ceiling the budget maths cannot see is a ceiling
 * the budget maths gets wrong.
 *
 * Thinking is on by default on Haiku 5.5 and is billed inside the output, so
 * these leave room for it.
 */
export const classifyMaxTokens = 3_000;
export const rewriteMaxTokens = 4_000;

/**
 * How many times call 1 may run for one check: one try, then one retry on
 * unusable output (ADR D9). The cap has to charge for both, because an
 * adversary can make the first attempt fail.
 */
export const classifyAttempts = 2;
