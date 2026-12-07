import { PRODUCT } from "@rulebook/names";

/**
 * Copy for input that is not a prompt to rewrite (SPEC section 4).
 * Product names come from the rulebook, never from here.
 */
export const messages = {
  notAPrompt: "Paste the prompt you would send to Claude.",
  apiSystemPrompt: `This looks like a prompt for the API rather than for the Claude apps. ${PRODUCT.apiPromptGuide} is written for that.`,

  /** Either call stopped with a refusal (ADR D9). */
  refusal: "Preflight can't help with this prompt.",
  /** Over the input limit (ADR D7.1). */
  tooLong: "That is longer than Preflight can check. Trim it and try again.",
  /** Call 1 came back unusable twice. */
  tryAgain: "Something went wrong reading that prompt. Try again.",
  /** Over the per-IP hourly limit (ADR D7.3). */
  hourlyLimit: "Hourly limit reached. Try again later.",
  /** Preflight's own daily cap (ADR D7.4). */
  dailyLimit: "Daily limit reached. Try again tomorrow.",
  /** Anything wrong on the API side: credits, auth, rate limit, outage. */
  resting: "Preflight is resting. Try again later.",
  /**
   * A request from somebody else's page (security review H1). Nobody using
   * Preflight's own form sees this, so it says what happened and no more.
   */
  offSite: "Preflight only answers its own page.",
} as const;
