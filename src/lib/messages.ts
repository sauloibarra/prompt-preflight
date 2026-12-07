import { PRODUCT } from "@rulebook/names";

/**
 * Copy for input that is not a prompt to rewrite (SPEC section 4).
 * Product names come from the rulebook, never from here.
 */
export const messages = {
  notAPrompt: "Paste the prompt you would send to Claude.",
  apiSystemPrompt: `This looks like a prompt for the API rather than for the Claude apps. ${PRODUCT.apiPromptGuide} is written for that.`,
} as const;
