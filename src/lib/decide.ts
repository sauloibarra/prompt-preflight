import { rulebook } from "@rulebook/index";
import { isStale } from "./freshness";
import { messages } from "./messages";
import { matches, matchingRules, type MatchContext } from "./match";
import type { CitedSource, Classification, Decision, Pick, Rule } from "./types";

/** At most this many reach the page (SPEC section 1). */
const limits = { notes: 3, upgrades: 3, warnings: 2 } as const;

function toPick(rule: Rule): Pick {
  const pick: Pick = { label: rule.label, why: rule.why, ruleIds: [rule.id] };
  if (rule.firstStep !== undefined) pick.firstStep = rule.firstStep;
  return pick;
}

/**
 * The winning rule for one line of the verdict: the highest-priority matching
 * rule that is allowed to decide. Notes and tier 2 or 3 rules never win.
 */
function decidingPick(kind: "product" | "model" | "effort", context: MatchContext): Rule | null {
  const candidates = rulebook.byKind[kind].filter(
    (rule) => rule.note !== true && rule.source.tier === 1 && matches(rule, context),
  );
  if (candidates.length === 0) return null;

  const sorted = [...candidates].sort((a, b) => b.priority - a.priority);
  const [winner, runnerUp] = sorted;
  if (winner === undefined) return null;
  if (runnerUp !== undefined && runnerUp.priority === winner.priority) {
    // The rulebook check should make this unreachable. If it ever fires, the
    // answer would depend on array order, which is worse than an error.
    throw new Error(
      `Two ${kind} rules tie on priority ${winner.priority}: ${winner.id} and ${runnerUp.id}`,
    );
  }
  return winner;
}

/** Advice that does not decide anything: tips, and tactics like ultrathink. */
function collectNotes(context: MatchContext): Pick[] {
  const noteRules = [
    ...rulebook.byKind.product,
    ...rulebook.byKind.model,
    ...rulebook.byKind.effort,
  ].filter((rule) => rule.note === true || rule.source.tier > 1);

  return matchingRules(noteRules, context).slice(0, limits.notes).map(toPick);
}

/**
 * Every cited rule's source, so the page can tag each line, carrying the day
 * the rule was last confirmed and whether that has gone stale (SPEC 7, M5).
 */
function attachSources(decision: Omit<Decision, "sources">, now: Date): Decision {
  const cited = new Set<string>([
    ...(decision.product?.ruleIds ?? []),
    ...(decision.model?.ruleIds ?? []),
    ...(decision.effort?.ruleIds ?? []),
    ...decision.notes.flatMap((pick) => pick.ruleIds),
    ...decision.upgrades.flatMap((pick) => pick.ruleIds),
    ...decision.warnings.flatMap((pick) => pick.ruleIds),
  ]);

  const sources: Record<string, CitedSource> = {};
  for (const rule of rulebook.all) {
    if (!cited.has(rule.id)) continue;
    sources[rule.id] = {
      ...rule.source,
      lastVerified: rule.lastVerified,
      stale: isStale(rule, now),
    };
  }

  return { ...decision, sources };
}

/**
 * Maps a classification to the verdict, using the rulebook and nothing else.
 *
 * Plain code decides. No model picks the product, model or effort.
 *
 * `now` is only there to work out which rules have gone stale, and is a
 * parameter so a test can look at a day that has not arrived yet.
 */
export function decide(classification: Classification, now: Date = new Date()): Decision {
  const base = {
    inputKind: classification.inputKind,
    product: null,
    model: null,
    effort: null,
    notes: [] as Pick[],
    upgrades: [] as Pick[],
    warnings: [] as Pick[],
    rules: rulebook.meta,
  };

  if (classification.inputKind === "not_a_prompt") {
    return attachSources({ ...base, rewrite: false, message: messages.notAPrompt }, now);
  }

  const context: MatchContext = { ...classification };

  if (classification.inputKind === "api_system_prompt") {
    const productRule = decidingPick("product", context);
    return attachSources(
      {
        ...base,
        rewrite: false,
        message: messages.apiSystemPrompt,
        product: productRule === null ? null : toPick(productRule),
      },
      now,
    );
  }

  // Order matters: each step can limit the next (SPEC section 2).
  const productRule = decidingPick("product", context);
  if (productRule !== null) context.product = productRule.label;

  const modelRule = decidingPick("model", context);
  if (modelRule !== null) context.model = modelRule.label;

  const effortRule = decidingPick("effort", context);
  if (effortRule !== null) context.effort = effortRule.label;

  const decision: Omit<Decision, "sources"> = {
    ...base,
    rewrite: true,
    product: productRule === null ? null : toPick(productRule),
    model: modelRule === null ? null : toPick(modelRule),
    effort: effortRule === null ? null : toPick(effortRule),
    notes: collectNotes(context),
    upgrades: matchingRules(rulebook.byKind.upgrade, context).slice(0, limits.upgrades).map(toPick),
    warnings: matchingRules(rulebook.byKind.warning, context).slice(0, limits.warnings).map(toPick),
  };

  // The other plausible reading, when call 1 found the prompt ambiguous.
  // Call 1 returns the second reading as prose, not as features, so Preflight
  // cannot decide a product for it. It says so rather than guessing.
  if (classification.ambiguity === "high" && classification.secondReading !== undefined) {
    decision.alternate = {
      label: "It could also mean something else",
      why: `If you meant: ${classification.secondReading}. Check that as its own prompt.`,
      ruleIds: [],
    };
  }

  return attachSources(decision, now);
}

/**
 * The rewrite rules model call 2 receives: the shared rules plus the rules for
 * the decided product only (SPEC section 5).
 */
export function rewriteRulesFor(
  classification: Classification,
  product: string | null,
): readonly Rule[] {
  const context: MatchContext = { ...classification };
  if (product !== null) context.product = product;
  return matchingRules(rulebook.byKind.rewrite, context);
}
