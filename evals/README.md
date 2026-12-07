# Evals

These call the Claude API and spend credits. They are deliberately outside
`npm run check` and outside CI, so they only run when somebody asks for them.

```bash
npm run evals
```

## What they measure

| Check | Target | Where it comes from |
|---|---|---|
| Classification accuracy on `inputKind`, `taskType`, `recurring`, `touchesRepo` | 90% exact on all four | SPEC 6.2 |
| Rewrites that invented a file name, number or date | zero, a hard failure | SPEC 6.2 |
| Time to verdict | median under 2 seconds | SPEC 6.2 |
| Tokens in, tokens out, thinking tokens, cost per check | measured, replaces the ADR estimate | ADR D6 |

Only four classification fields are scored. The rest shape the advice but are
judgement calls, and scoring a judgement call against one person's opinion
measures agreement rather than accuracy.

## What they cannot measure

Whether a rewrite is actually better. The run writes `evals/blind-review.md`
with the original and the rewrite for each of the twenty prompts, and a person
scores it. The target is that the rewrite is preferred or equal at least 85% of
the time. Reading that file after writing the rewrites is not a blind review, so
get somebody else to score it, or at least read B before A.

## Before you run them

The run needs these set, and fails fast with a plain message if any is missing:

- `ANTHROPIC_API_KEY`, the key made for Preflight
- `PREFLIGHT_CLASSIFY_MODEL`, `PREFLIGHT_CLASSIFY_EFFORT`
- `PREFLIGHT_REWRITE_MODEL`, `PREFLIGHT_REWRITE_EFFORT`

Put them in `.env.local`, which git ignores. Copy `.env.example` to start.

One thing to watch: if `ANTHROPIC_BASE_URL` is set in your shell, the SDK sends
requests there instead of to the Claude API. Some development tools set it.
Check with `echo $ANTHROPIC_BASE_URL` and unset it for the run if you did not
set it on purpose.

## After you run them

Two numbers go back into the repo:

1. The per-check cost, into the ADR cost table in place of the estimate, and
   into `MEASURED_COST_PER_CHECK_USD`, which is what the daily cap divides by.
2. The accuracy figure, in the milestone report.

A run costs real money. It is 40 classification calls and 20 full checks, so
roughly 60 classifications and 20 rewrites.
