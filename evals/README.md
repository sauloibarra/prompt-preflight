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

Whether a rewrite is actually better. A person decides that, and the run sets
the comparison up for them.

`npm run evals` writes two files, both git-ignored:

- `evals/blind-review.md`, twenty pairs. Each pair shows the prompt as it was
  written and the prompt Preflight rewrote, as A and B, in an order that
  changes from pair to pair. The heading is a number, so nothing on the page
  says which is which.
- `evals/blind-review-key.md`, which side holds the rewrite in each pair.

Write A, B or `no difference` after each question, then:

```bash
npm run score
```

It maps the answers through the key and prints how often the rewrite was
preferred or equal, against the 85% target in SPEC 6.2. It spends nothing.

Two things to be honest about. Opening the key first makes the number
meaningless, and so does scoring rewrites you watched being generated: the
strongest version is somebody else scoring it cold. The sheet is replaced on
every run, so score it before running the evals again.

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
