import { z } from "zod";
import { scales, type Rule } from "./types";

const scalar = z.union([z.string(), z.number(), z.boolean()]);

const matcherSchema = z.union([
  scalar,
  z.object({ oneOf: z.array(scalar).min(1) }).strict(),
  z.object({ not: scalar }).strict(),
  z.object({ atLeast: z.string() }).strict(),
]);

/** Fields a rule's condition may test: the classification, plus earlier picks. */
export const matchableFields = [
  "inputKind",
  "taskType",
  "size",
  "touchesRepo",
  "needsLocalFiles",
  "needsOutsideService",
  "needsWebsiteWithoutConnector",
  "wantsToolingChange",
  "recurring",
  "repeatedProcedure",
  "reasoningDifficulty",
  "longRunning",
  "priorAttemptFailed",
  "correctnessCritical",
  "ambiguity",
  "hasVerifiableCheck",
  "product",
  "model",
  "effort",
] as const;

// Enum-keyed records are exhaustive in Zod 4, and a condition names only the
// fields it tests, so this is a partial record.
const whenSchema = z.partialRecord(z.enum(matchableFields), matcherSchema);

export const ruleSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/, "id must be dotted snake_case"),
    kind: z.enum(["product", "model", "effort", "upgrade", "warning", "rewrite"]),
    when: whenSchema,
    priority: z.number().int().nonnegative(),
    label: z.string().min(1),
    why: z.string().min(1),
    firstStep: z.string().min(1).optional(),
    note: z.boolean().optional(),
    source: z
      .object({
        url: z.string().min(1),
        title: z.string().min(1),
        tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        author: z.string().min(1).optional(),
      })
      .strict(),
    lastVerified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "lastVerified must be an ISO date"),
  })
  .strict();

/** Kinds whose winning rule becomes a line of the verdict. */
export const decidingKinds = ["product", "model", "effort"] as const;

/**
 * Invariants that a shape check cannot express. Returns the problems it finds
 * rather than throwing, so a test can report all of them at once.
 */
export function rulebookProblems(rules: readonly Rule[]): string[] {
  const problems: string[] = [];

  const seen = new Set<string>();
  for (const rule of rules) {
    if (seen.has(rule.id)) problems.push(`duplicate rule id: ${rule.id}`);
    seen.add(rule.id);
  }

  for (const rule of rules) {
    const parsed = ruleSchema.safeParse(rule);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        problems.push(`${rule.id}: ${issue.path.join(".")} ${issue.message}`);
      }
    }

    for (const [field, matcher] of Object.entries(rule.when)) {
      if (
        matcher !== null &&
        typeof matcher === "object" &&
        "atLeast" in matcher &&
        !(field in scales)
      ) {
        problems.push(`${rule.id}: atLeast used on ${field}, which is not an ordered scale`);
      }
    }

    const decides =
      (decidingKinds as readonly string[]).includes(rule.kind) && rule.note !== true;
    if (decides && rule.source.tier !== 1) {
      problems.push(
        `${rule.id}: tier ${rule.source.tier} cannot decide a verdict. Mark it note: true or find a tier 1 source.`,
      );
    }
  }

  // Two deciding rules of one kind must never share a priority, or the winner
  // would depend on array order.
  for (const kind of decidingKinds) {
    const byPriority = new Map<number, string[]>();
    for (const rule of rules) {
      if (rule.kind !== kind || rule.note === true) continue;
      const ids = byPriority.get(rule.priority) ?? [];
      ids.push(rule.id);
      byPriority.set(rule.priority, ids);
    }
    for (const [priority, ids] of byPriority) {
      if (ids.length > 1) {
        problems.push(`${kind} rules share priority ${priority}: ${ids.join(", ")}`);
      }
    }
  }

  return problems;
}
