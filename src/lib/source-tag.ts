import { OWN_AUTHOR } from "@rulebook/sources";
import type { RuleSource } from "./types";

/**
 * The short word the page shows next to a line of the verdict, so a reader can
 * see what the advice rests on before they trust it (ADR D3).
 *
 * Tier 1 decides a verdict. Tier 2 shapes notes and upgrades. Tier 3 is opinion
 * and never decides. A rule of Preflight's own says so plainly rather than
 * borrowing anyone's authority.
 */
export function sourceTag(source: RuleSource): string {
  if (source.author === OWN_AUTHOR) return "Our own rule";
  if (source.tier === 3) return "Community";
  if (source.url.includes("academy.claude.com")) return "Academy";
  if (source.tier === 2) return "Anthropic blog";
  if (source.url.includes("support.claude.com")) return "Help Center";
  return "Docs";
}

/** True when the source is a page somebody can open. */
export function isLinkable(source: RuleSource): boolean {
  return source.url.startsWith("https://");
}
