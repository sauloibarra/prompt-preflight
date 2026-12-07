import type { Rule, RuleKind, RulebookMeta } from "@/lib/types";
import { rulebookProblems } from "@/lib/rule-schema";
import { effortRules } from "./effort";
import { modelRules } from "./models";
import { productRules } from "./products";
import { rewriteRules } from "./rewrites";
import { upgradeRules } from "./upgrades";
import { warningRules } from "./warnings";
import { RULEBOOK_VERIFIED, RULEBOOK_VERSION } from "./version";

const all: readonly Rule[] = Object.freeze([
  ...productRules,
  ...modelRules,
  ...effortRules,
  ...upgradeRules,
  ...warningRules,
  ...rewriteRules,
]);

// The rulebook is data in the repo, so a mistake in it is a build-time mistake.
// Loading it with a problem would serve wrong advice, so refuse to load.
const problems = rulebookProblems(all);
if (problems.length > 0) {
  throw new Error(`Rulebook is invalid:\n- ${problems.join("\n- ")}`);
}

const byKind = Object.freeze({
  product: productRules,
  model: modelRules,
  effort: effortRules,
  upgrade: upgradeRules,
  warning: warningRules,
  rewrite: rewriteRules,
}) satisfies Record<RuleKind, readonly Rule[]>;

export const meta: RulebookMeta = Object.freeze({
  version: RULEBOOK_VERSION,
  verified: RULEBOOK_VERIFIED,
});

export const rulebook = Object.freeze({ all, byKind, meta });

export { all as allRules, byKind as rulesByKind };
