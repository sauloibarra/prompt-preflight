/**
 * The one place the product name lives (ADR D10).
 * Never write the product name anywhere else.
 */
export const productName = process.env["NEXT_PUBLIC_PREFLIGHT_NAME"] ?? "Preflight";

/** Hard input limit in characters (ADR D7.1). */
export const maxPromptChars = 8_000;
