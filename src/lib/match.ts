import { scales, type Classification, type Matcher, type Rule, type Scalar } from "./types";

/**
 * A classification plus whatever has been decided so far. The product limits
 * the model and the model limits the effort (SPEC section 2), so a rule can
 * test an earlier pick by its label. Both sides of that comparison come from
 * `rulebook/names.ts`, so they are the same constant rather than loose text.
 */
export type MatchContext = Classification & {
  product?: string;
  model?: string;
  effort?: string;
};

function matchesField(field: string, actual: unknown, matcher: Matcher): boolean {
  if (typeof matcher === "object" && matcher !== null) {
    if ("oneOf" in matcher) {
      return matcher.oneOf.includes(actual as Scalar);
    }
    if ("not" in matcher) {
      // An undecided value does not satisfy a `not`: there is nothing to compare.
      return actual !== undefined && actual !== matcher.not;
    }
    if ("atLeast" in matcher) {
      const scale: readonly string[] | undefined = scales[field as keyof typeof scales];
      if (scale === undefined) {
        throw new Error(`atLeast used on ${field}, which is not an ordered scale`);
      }
      const actualIndex = scale.indexOf(actual as string);
      const floorIndex = scale.indexOf(matcher.atLeast);
      if (actualIndex < 0 || floorIndex < 0) {
        throw new Error(`atLeast on ${field}: unknown value in [${String(actual)}, ${matcher.atLeast}]`);
      }
      return actualIndex >= floorIndex;
    }
  }
  return actual === matcher;
}

/** True when every condition on the rule holds. An empty `when` always holds. */
export function matches(rule: Rule, context: MatchContext): boolean {
  for (const [field, matcher] of Object.entries(rule.when)) {
    if (matcher === undefined) continue;
    const actual = (context as Record<string, unknown>)[field];
    if (!matchesField(field, actual, matcher as Matcher)) return false;
  }
  return true;
}

/** Every matching rule, highest priority first. */
export function matchingRules(
  rules: readonly Rule[],
  context: MatchContext,
): readonly Rule[] {
  return rules.filter((rule) => matches(rule, context)).sort((a, b) => b.priority - a.priority);
}
