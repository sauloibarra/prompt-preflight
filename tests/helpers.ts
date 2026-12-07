import type { Decision } from "@/lib/types";

/** Every rule id the decision cites, wherever it appears. */
export function citedRuleIds(decision: Decision): string[] {
  return [
    ...(decision.product?.ruleIds ?? []),
    ...(decision.model?.ruleIds ?? []),
    ...(decision.effort?.ruleIds ?? []),
    ...decision.notes.flatMap((pick) => pick.ruleIds),
    ...decision.upgrades.flatMap((pick) => pick.ruleIds),
    ...decision.warnings.flatMap((pick) => pick.ruleIds),
  ];
}
