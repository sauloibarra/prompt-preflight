# Preflight

Paste a prompt, get the Claude product, model and effort level that fit it, a
rewrite that is more likely to work first time, and the upgrades worth knowing
about. Advice only.

Unofficial. Not affiliated with, endorsed by, or connected to Anthropic.

Live at
[prompt-preflight-arise-technology-team.vercel.app](https://prompt-preflight-arise-technology-team.vercel.app).

## How it works

Two calls to the Claude API, and no agent framework between them.

1. **A model reads your prompt and describes it.** Size, task type, whether it
   touches a repository, how hard the thinking is, what the prompt leaves out.
   Features only. The model never names a product, a model or an effort level.
2. **Plain code decides.** `decide()` maps that description to a verdict using
   the rules in `/rulebook`, in order: the product limits the model, and the
   model limits the effort. The same description always gives the same verdict.
3. **A second call rewrites the prompt** for the product that was decided, with
   the rewrite rules for that product and no others.

Anything the rewrite would have to invent, such as a file path or a deadline,
comes back as a `[bracket]` blank for you to fill in.

## The rules

63 rules live in `/rulebook` as data. Each one carries the page it came from, a
trust tier and the date somebody last opened that page and confirmed the claim.

- **Tier 1**, Anthropic's documentation and Help Center. The only rules allowed
  to decide which product, model or effort level you see.
- **Tier 2**, Anthropic's blog and Academy. These shape suggestions and the
  rewrite, and never decide a verdict.
- **Tier 3**, named community experts. Shown as opinion.
- A handful are Preflight's own rules about how a rewrite should be written,
  marked as such rather than dressed up as somebody else's advice. They are
  written down in [`docs/REWRITE-POLICY.md`](docs/REWRITE-POLICY.md).

Rules change through a pull request, never at runtime. Every change bumps the
rulebook version and adds a line to [`CHANGELOG.md`](CHANGELOG.md), and a rule
nobody has checked for 45 days says so on the line of the verdict it decided.
The check fails on a rule edited without a new `lastVerified` date, so a claim
cannot change without somebody reopening its source.

## Proposing a rule

Open a [rule proposal](.github/ISSUE_TEMPLATE/rule-proposal.yml) issue. A
proposal needs the claim in one sentence, the URL of the page that states it,
and when the advice should apply. Guidance that no public page states can still
be useful, but it goes in as Preflight's own rule and is labelled that way.

What will not be accepted: a rule with no source, a rule sourced to a page that
does not actually say it, and anything that asks a model rather than the rules
to pick the product, model or effort.

## Running it

```bash
npm ci
npm run dev        # http://localhost:3000
npm run check      # typecheck, lint, test. This is the gate.
npm run build
```

Copy `.env.example` to `.env.local` and fill in the API key. The site builds and
the page renders without one; only the check itself needs it. `npm run evals`
spends real credit and is deliberately outside `npm run check`.

The header can carry a link back out to the site this tool is linked from.
Nothing is hardcoded and there is no default, so a fork ships no such link
until `NEXT_PUBLIC_PREFLIGHT_HOME_URL` names a site, which is the point: a copy
of this repository should never advertise somebody else's. The name beside it,
`NEXT_PUBLIC_PREFLIGHT_HOME_NAME`, is optional and falls back to the address's
host. `NEXT_PUBLIC_PREFLIGHT_NAME` renames the product the same way. All three
are read at build time, so set them in the host's build environment and deploy
for a change to show.

| Path | What is in it |
|---|---|
| `rulebook/` | The rules, their sources and the version |
| `src/lib/` | The decision engine, the two calls, the guardrails |
| `app/` | The page, the changelog, the privacy page, the route |
| `fixtures/` | Classifications with the verdict each one must produce |
| `tests/` | The gate, including the guardrails and the release rules |
| `docs/` | The architecture decision record, the research cycle, the handoff |

## Your prompt

The prompt goes to Anthropic's API, which is the point, and nowhere else. It is
never written to a database, a log line, an analytics event or an error report.
Counters only. There is no account and nothing is kept between visits.

Do not paste passwords, keys or anything private about somebody else.

## Licence

MIT. See [`LICENSE`](LICENSE).
