# Handoff

Where Preflight stands, written so that somebody picking this up cold, including
a future session with no memory of building it, can carry on without re-deriving
anything.

Last updated after M3, 2026-12-06.

## Read these first, in this order

1. `CLAUDE.md`, the rules that govern all work here. Short, and several of its
   rules are easy to break by accident.
2. `docs/adr/ADR-0001-preflight-architecture.md`, why the thing is built the way
   it is. Sections 8 and 9 record what the build found that the ADR got wrong.
3. `SPEC.md`, what to build and how to prove it works. Section 7 lists the
   milestones.

## Where it lives

| Thing | Where |
|---|---|
| Code | `github.com/sauloibarra/prompt-preflight`, private |
| Site | `prompt-preflight-arise-technology-team.vercel.app`, public |
| Vercel project | `prompt-preflight`, in the Arise Technology Team |
| API key | A non-default Console workspace, with its own spend limit |

The Vercel project is standalone. It shares nothing with the Mentionista project
beyond the team billing account. Keep it that way: no Preflight setting belongs
in the `mentionista` project.

Pushing to `main` deploys to production. Pull requests get their own preview,
which stays behind a Vercel login while production is public.

## Running it

```bash
npm ci
npm run dev        # http://localhost:3000
npm run check      # typecheck, lint, test. This is the gate.
npm run build
```

`.env.local` holds the key and the model ids. It is git-ignored. Copy
`.env.example` if it is missing. Without it the site still builds and the page
still renders; only `/api/analyze` returns "Preflight is resting".

## Done so far

**M1, the rules engine.** 63 rules in `/rulebook`, each with a source URL, a
trust tier and a `lastVerified` date. `decide()` maps a classification to a
verdict in plain code. 31 fixtures. The rulebook refuses to load if a tier 2
source tries to decide a verdict, or if two deciding rules tie on priority.

**M2, the analyse route.** Call 1 classifies with structured outputs using the
same Zod schema the rules read. Call 2 streams a rewrite built from the shared
rewrite rules plus the rules for the decided product only. `POST /api/analyze`
answers newline-delimited JSON: verdict first, then rewrite deltas, then the
blanks and notes.

**M3, the page.** One input, one button, one output area, in light and dark, down
to 375px. A worked example before the first check, built by the real rules engine
so it cannot drift. Every line of the verdict links its source.

124 tests pass. 73 files.

## What is left

**M4, guardrails.** Per-IP rate limiting, the daily cap, friendly limit messages.
The privacy page already exists, built during M3. This milestone needs a small
key-value store from the Vercel Marketplace, which is a setup step somebody has
to do in the Vercel dashboard. `dailyCap()` and `MEASURED_COST_PER_CHECK_USD` are
already in place and tested; nothing reads them yet.

**M5, the release cycle.** CI that fails a pull request changing a rule without
updating its `lastVerified`, or changing the rulebook without a version bump and
a `CHANGELOG.md` line. The stale marker for rules older than 45 days has a tested
helper in `src/lib/freshness.ts` but nothing shows it yet.

**M6, launch.** README, licence, rule-proposal template, and the security review
that SPEC section 7 now carries as a gate.

## Owed, and easy to forget

- **Nine more fixtures.** SPEC 6.1 wants the ten named cases plus thirty more
  before launch. There are 31 in total, so 21 of the thirty are written.
- **The blind rewrite review.** `npm run evals` writes
  `evals/blind-review.md` with twenty original-and-rewrite pairs. A person has to
  score it; the target is that the rewrite wins or ties 85% of the time. Nobody
  has scored it. Whoever generated the rewrites cannot score them blind.
- **Three owner decisions** in ADR section 3 are still at their defaults: the
  name, whether the repo goes public under MIT, and the monthly budget.

## Things that will catch you out

**The evals spend real money.** `npm run evals` makes 60 API calls. A run costs
about two cents and takes under a minute. It is deliberately outside CI and
outside `npm run check`. Never wire it into either.

**`ANTHROPIC_BASE_URL`** is set in some development shells and will send the eval
requests somewhere other than the Claude API. Run `env -u ANTHROPIC_BASE_URL npm
run evals` if you are unsure.

**The invented-specifics screen reports false positives.** `findInventedSpecifics`
reads text rather than understanding it. It has already been wrong about numbered
lists, the word "may", a rewrite citing its own steps, and "exits with status 0".
Each of those now has a test. When a run flags something, read the actual text in
`evals/blind-review.md` before believing it.

**Call 1 is only as good as its field descriptions.** Accuracy sat at 80% until
the Zod schema in `src/lib/types.ts` described what each field means. If accuracy
drops, look there before touching the rules.

**The product, model and effort names live in `rulebook/names.ts` and nowhere
else.** A guardrail test fails the build if the product name appears in any file
but `src/lib/config.ts`. It has already caught two accidents.

**Nothing may log prompt text or a rewrite.** A guardrail test fails the build on
any `console.*` call in `app/` or `src/`. Counters only.

## Where the measured numbers came from

A check costs **$0.00078**, measured over 20 end-to-end checks on Haiku 5.5. The
verdict lands in about 1.7 seconds. Classification scores 92.5% on the four
scored fields. These replaced estimates that were roughly twice as expensive.
Re-measure after any prompt change: `npm run evals` prints a fresh cost report
and writes `evals/report.txt`.
