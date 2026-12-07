/**
 * The one place the product name lives (ADR D10).
 * Never write the product name anywhere else.
 */
export const productName = process.env["NEXT_PUBLIC_PREFLIGHT_NAME"] ?? "Preflight";

/**
 * The site this tool is linked from, so a visitor can get back to it in one
 * tap instead of reaching for the back button. Like the product name, it sits
 * here rather than in a component, and an env var moves it in one edit.
 */
export const homeSiteName = process.env["NEXT_PUBLIC_PREFLIGHT_HOME_NAME"] ?? "Arise Tech Co";
export const homeSiteUrl =
  process.env["NEXT_PUBLIC_PREFLIGHT_HOME_URL"] ?? "https://arisetechco.com";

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
