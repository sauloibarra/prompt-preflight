/**
 * The one place the product name lives (ADR D10).
 * Never write the product name anywhere else.
 */
export const productName = process.env["NEXT_PUBLIC_PREFLIGHT_NAME"] ?? "Preflight";

/** Hard input limit in characters (ADR D7.1). */
export const maxPromptChars = 8_000;

/**
 * The site this tool is linked from, so a visitor can get back to it in one
 * tap instead of reaching for the back button. Like the product name, it sits
 * here rather than in a component, and an env var moves it in one edit.
 */
export const homeSiteName = process.env["NEXT_PUBLIC_PREFLIGHT_HOME_NAME"] ?? "Arise Tech Co";
export const homeSiteUrl =
  process.env["NEXT_PUBLIC_PREFLIGHT_HOME_URL"] ?? "https://arisetechco.com";
