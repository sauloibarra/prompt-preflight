# Handoff

Where Preflight stands, written so that somebody picking this up cold, including
a future session with no memory of building it, can carry on without re-deriving
anything.

Last updated after rules 0.2.0, 2026-12-24.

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
| Counter store | Upstash Redis `preflight-kv`, from the Vercel Marketplace |

The Vercel project is standalone. It shares nothing with the Mentionista project
beyond the team billing account. Keep it that way: no Preflight setting belongs
in the `mentionista` project.

Pushing to `main` deploys to production. Pull requests get their own preview,
which stays behind a Vercel login while production is public. Previews carry the
API key too, so a check on a preview spends real credit.

## Running it

```bash
npm ci
npm run dev        # http://localhost:3000
npm run check      # typecheck, lint, test. This is the gate.
npm run build
```

`.env.local` holds the key, the model ids, the budget numbers and the two
Upstash keys. It is git-ignored. Vercel injects the Upstash keys rather than a
person typing them, so run `vercel env pull` to get them, and copy
`.env.example` for the rest if it is missing. Without them the site still builds
and the page still renders; only `/api/analyze` returns "Preflight is resting".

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

**M4, the guardrails.** A per-IP sliding window, `RATE_LIMIT_CHECKS_PER_HOUR` an
hour and 10 by default, plus the computed daily cap, both counted in the Upstash
store. `src/lib/limits.ts` holds the two counters and returns one verdict, which
the route turns into a message and a status. Both checks run before the Anthropic
client is constructed, so a refused request never touches the key.

**M5, the release cycle.** Two halves. The guard in `tests/release.test.ts`
compares `/rulebook` against the commit the branch grew from and fails the check
when a rule's wording changed without a new `lastVerified`, or when the rulebook
changed without a version bump and a `CHANGELOG.md` line. The marker: `decide`
now sends `lastVerified` and a decided `stale` with every cited source, so a rule
past 45 days says so on the line of the verdict it decided, and the changelog
page names every stale rule.

**M6, launch.** `README.md`, an MIT `LICENSE`, a rule-proposal issue form in
`.github/ISSUE_TEMPLATE/`, and the security review in
`docs/SECURITY-REVIEW.md`. The review found nothing wrong in the four areas
SPEC section 7 names and added five response headers in `next.config.ts`,
which `tests/headers.test.ts` covers.

The last nine fixtures SPEC 6.1 owed are in, bringing it to 40. They pin
boundaries rather than coverage, which was already complete: which product wins
when two could, that a standing duty is not a schedule, and that the page drops
the quietest warning when three match.

174 tests passed at that point.

**Rules 0.2.0, the first research cycle, 2026-12-24.** Every cited page was
reopened. `CHANGELOG.md` lists what moved; ADR section 12 says what it means for
the build. The evals have not been run against it.

## What is left

**Turning the repository public.** ADR decision 2's default is yes, under MIT,
and the licence file is in. Flipping the visibility is one action on GitHub and
is the owner's to take.

## Owed, and easy to forget

- **An eval run for rules 0.2.0.** Call 2 now carries two more rules for every
  prompt, and one or two more for code and multi-step tasks. The cost per check
  and the invented-specifics screen were last measured without them. The two to
  watch are "say how far to go", which could tempt a rewrite into widening the
  scope, and "keep the reason", which could tempt it into making one up. Both
  tell it not to.

- **The blind rewrite review.** `npm run evals` writes
  `evals/blind-review.md` with twenty original-and-rewrite pairs. A person has to
  score it; the target is that the rewrite wins or ties 85% of the time. Nobody
  has scored it. Whoever generated the rewrites cannot score them blind.
- **The production-log sample.** SPEC 6.3 wants a codebase search and a
  production log sample to confirm no prompt text is ever logged. A test enforces
  the codebase half. The log half needs live traffic, so it is still open, and
  the security review records it as the one thing still owed.
- **Two owner decisions** in ADR section 3 are still at their defaults: the
  name, and the monthly budget. The third is settled: the repository went public
  under MIT on 2026-12-07, which is decision 2's default taken.

## Things that will catch you out

**A rulebook change now has to pay for itself.** Edit a rule's wording and the
check fails until you set its `lastVerified` to the day you reopened the source.
Touch `/rulebook` at all and it fails until `RULEBOOK_VERSION` moves and
`CHANGELOG.md` has a `## Rules X.Y.Z` line for the new version. The guard reads
rule files as text, because it compares against a git revision rather than the
working tree, so it needs history: `.github/workflows/ci.yml` checks out with
`fetch-depth: 0`. With no base commit to compare against, outside CI, it stays
quiet.

**The freshness marker depends on the date, so the pages rebuild hourly.** `/`
and `/changelog` both carry `export const revalidate = 3600`. Without it a
prerendered page would keep claiming every rule is current through exactly the
quiet stretch the marker is for. Staleness is decided on the server and sent
with the verdict, never worked out from the visitor's clock.

**The evals spend real money.** `npm run evals` makes 60 API calls. A run costs
about two cents and takes under a minute. It is deliberately outside CI and
outside `npm run check`. Never wire it into either.

**`ANTHROPIC_BASE_URL`** is set in some development shells and will send the eval
requests somewhere other than the Claude API. Run `env -u ANTHROPIC_BASE_URL npm
run evals` if you are unsure.

**The invented-specifics screen reports false positives.** `findInventedSpecifics`
reads text rather than understanding it. It has already been wrong about numbered
lists, the word "may", a rewrite citing its own steps, "exits with status 0", a
rewrite citing a run of its own steps ("steps 3 and 4"), and a rewrite numbering
its own output ("numbered 1 to 12"). Each of those now has a test. When a run
flags something, read the actual text in `evals/blind-review.md` before believing
it: both flags in the 2026-12-07 run were false positives.

**Call 1 is only as good as its field descriptions.** Accuracy sat at 80% until
the Zod schema in `src/lib/types.ts` described what each field means. If accuracy
drops, look there before touching the rules.

**The product, model and effort names live in `rulebook/names.ts` and nowhere
else.** A guardrail test fails the build if the product name appears in any file
but `src/lib/config.ts`. It has already caught two accidents.

**Nothing may log prompt text or a rewrite.** A guardrail test fails the build on
any `console.*` call in `app/` or `src/`. Counters only.

**Preview and Production share one daily counter.** They share one Upstash
database, which is right, because they share one API key and one budget. It does
mean a check on a preview spends a slot out of production's day.

**The limits fail closed.** When the store cannot be reached, `/api/analyze`
returns "Preflight is resting" rather than running uncapped. That is deliberate
and follows the precedent in `src/lib/budget.ts`: when the budget machinery
cannot be trusted, stop spending. Upstash's `timeout` option would fail open
instead and is left unset on purpose. Flipping it trades the daily cap for
staying up through a Redis outage.

**The store's variables are named `KV_*`, not `UPSTASH_*`.** The Marketplace
injects `KV_REST_API_URL` and `KV_REST_API_TOKEN`. `Redis.fromEnv()` does fall
back to those names, but `readLimitConfig` reads them explicitly so a missing one
gives a clear error instead of an opaque failure inside the library.

## Where the measured numbers came from

A check costs **$0.00078**, measured over 20 end-to-end checks on Haiku 5.5. The
verdict landed in about 1.7 seconds. Classification scored 92.5% on the four
scored fields. These replaced estimates that were roughly twice as expensive.
Re-measure after any prompt change: `npm run evals` prints a fresh cost report
and writes `evals/report.txt`.

**A second run, 2026-12-07, after M6.** No prompt changed between the two.

| | M2 | 2026-12-07 |
|---|---|---|
| Cost per check | $0.00078 | $0.00077 |
| Classification, all four fields | 92.5% | 95% (38/40) |
| Verdict, median | ~1,700 ms | 2,334 ms |
| Whole check, median | ~5,400 ms | 5,952 ms |

Cost and accuracy held. **The verdict missed its 2 second target**, and the eval
asserts that target, so a run now fails on timing alone. Nothing in the two
calls changed, so this is either API latency on the day or something that has
moved underneath. Two runs is not a trend. Measure it again before changing
anything: if it holds above 2 seconds, the honest choices are to say so in
SPEC section 1 or to make call 1 cheaper, not to relax the assertion quietly.

The two classification misses this run, both arguable rather than wrong:
"Chart our signups by week" came back `deliverable` where the fixture wants
`data_analysis`, and "Pull the last six invoices from our supplier's web portal"
came back `browser_action` where the fixture wants `research`.
