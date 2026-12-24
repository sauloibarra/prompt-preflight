# ADR-0001: Preflight architecture

- **Status:** Final for build. Three owner decisions remain (section 3). Defaults apply if Saul says nothing.
- **Date:** 2026-12-06 (second review the same day; changes listed in section 7)
- **Working title:** Preflight. "Check your prompt before you send it to Claude."
- **Owner:** Saul. **Builder:** Claude Code.

## 1. Context

People waste Claude usage in four ways: wrong product, wrong model, wrong effort level, weak prompt. Preflight is a free public web tool, in the spirit of an IP reputation checker. You paste the prompt you were about to send. It tells you:

1. Which Claude product fits the job.
2. Which model fits.
3. Which effort level fits.
4. A rewritten prompt that is more likely to work first time.
5. Whether the job should really be a scheduled task, a skill, a project, a subagent, a hook, a connector or a mod.

Every recommendation shows the source it rests on. It is not a product for sale and not a lead magnet.

### Goals

- One page: one input box, one submit button, one output area. No account.
- Advice that traces to Anthropic documentation first, Anthropic staff guidance second, community experts third.
- Stays current through small rule releases, not rewrites.
- Cannot run up a surprise bill.

### Non-goals (v1)

- Sending the prompt to Claude for the user, or controlling their Claude apps.
- Accounts, history, saved prompts, share links.
- A browser extension, an API, or other languages.

### What already exists (quick search, 2026-12-06)

- **Anthropic's prompt improver and prompt generator** in the developer Console. They improve prompts for API developers. They do not pick a product, model or effort level for the Claude apps. Preflight sends API-style prompts there.
- **prompt-preflight** (GitHub, small): a command-line tool that rewrites prompts with Haiku. No product, model or effort advice. Note the shared word in the name.
- **Prompt Compass**: a plugin that diagnoses and rewrites prompts across several AI tools. Not a public web page.
- Nothing found that does all five jobs on a public page with sources. A quick search is not proof that nothing exists.

## 2. Decisions

### D1. Advisory only

Preflight returns advice the user carries back to Claude. There is no integration with the user's Claude account.

*Why:* Nothing in the researched docs offers a way for a third-party site to set the model or effort in someone's Claude app.

### D2. Classify, decide, then write. Two model calls, shown as they arrive.

1. **Classify (model call 1).** Reads the prompt and returns structured features only. Small, fast, schema-constrained.
2. **Decide (plain code).** Maps the features to product, then model, then effort, then upgrades and warnings, using the rulebook (D3). The order matters because the product limits the other choices. Example: Duet has no model choice.
3. **Show the verdict.** Product, model and effort appear at once.
4. **Write (model call 2).** Receives the prompt, the decided product, and only the rewrite rules for that product. Returns the rewritten prompt. It streams into the output area.

*Why two calls:* A good prompt for Claude Code is different from a good instruction for Duet or a good chat prompt. The rewrite has to know where the prompt is going, and that is decided by the rules after call 1. It also lets the verdict appear in about a second while the rewrite is still being written.

*Why rules decide:* Recommendations must be consistent, testable and sourced. A rules table gives the same answer every time, can be unit-tested without spending tokens, and is updated by editing data.

*Rejected:* one call that produces everything (the rewrite could not be tailored to the decided product). Letting the model pick the verdict freehand (it would drift and could not be regression-tested).

### D3. A curated rulebook in the repo, with three trust tiers

All product knowledge lives in versioned data files in the repo (`/rulebook`). Each rule has an id, a plain-English statement, the condition it applies to, a source URL, a tier, and a `lastVerified` date.

| Tier | Source | How the UI shows it |
|---|---|---|
| 1 | Anthropic docs and Help Center | "Docs" tag. Decides the verdict. |
| 2 | Anthropic staff posts, talks, Academy | "Creator" or "Academy" tag. Shapes the rewrite and tips. |
| 3 | Named community experts on an allowlist | "Community" tag. Shown as opinion only. Never decides the verdict. |

Rules are short paraphrases with a link. Preflight does not reproduce documentation text.

*Rejected:* searching the web on every request (slow, costly, inconsistent, exposes the model to untrusted pages). A vector database (the corpus is small).

### D4. Freshness: a manual research cycle, shipped through normal CI/CD

Rules are hardcoded data in the repo. They change only through a pull request. (Saul's decision.)

1. **Research.** Saul runs `docs/RESEARCH-PROMPT.md` in Claude chat. The same prompt every time keeps cycles comparable.
2. **Decide.** New guidance or a changed best practice? Yes or no.
3. **Ship.** If yes, a Claude Code session edits the rulebook on a branch. CI runs fixtures, typecheck and lint. Merge to main. Vercel deploys the release.

- Every release bumps the rulebook version and adds one line to `CHANGELOG.md`.
- The footer shows "Rules vX.Y, verified DATE" and links to a public changelog page.
- If a cycle finds nothing new, still merge a small PR that bumps `lastVerified`.
- Any rule older than 45 days shows a "may be out of date" marker.

*Risk:* The cycle only works if it happens. Put a recurring reminder behind step 1.

### D5. Stack: Next.js on Vercel, one server route

- Next.js App Router, TypeScript, one page and one streaming `POST /api/analyze` route.
- Rulebook loaded at build time from `/rulebook`.
- A small key-value store from the Vercel Marketplace, for rate-limit counters and the daily counter only.
- No database. No auth. GitHub Actions runs the checks. Vercel deploys on merge.

### D6. Model and funding

- **Call the Claude API directly** with a Console API key made for Preflight.
- **Fund it from the Ultra plan's monthly API credits.** Link the Console organization in Settings > Billing. Leave auto-reload off.
- **Both calls start on Haiku 5.5.** Call 1 at low effort. Call 2 at the model's default.
- **Evals decide.** Move call 2 to Sonnet 5.5 only if the evals say Haiku's rewrites are not good enough. Model ids and effort values come from environment variables, never from code.
- Use the API's structured outputs for call 1.

*Why:* The app follows its own advice: smallest model that clears the bar, proven by tests. The Help Center says Ultra includes $200 a month of API credits, that unused credits expire each cycle, and that when they run out with no purchased credits or auto-reload, "API requests stop until your next monthly credits arrive." That makes the credit a spending ceiling at no extra cost.

The credits cover the Messages API, the Message Batches API, the Console Playground, Claude Managed Agents and the Claude Agent SDK. They do not cover interactive Claude Code, extra usage inside the Claude apps, or Bedrock, Vertex and Foundry. Anything else in the linked organization that uses those surfaces draws on the same balance.

*Measured on 2026-12-06 over 20 end-to-end checks, each one classify call plus one rewrite call, on Haiku 5.5 at low effort for call 1 and the model default for call 2. No caching benefit, because the default cache lasts 5 minutes and a low-traffic site rarely hits it. List prices as of 2026-12-06:*

A check measured about 2,300 input and 280 output tokens for call 1, and about 1,100 input and 600 output tokens for call 2. Thinking is on by default on Haiku 5.5 and is billed as output; it measured about 177 tokens a check, so the worry that it would quietly dominate the bill did not materialise at low effort.

| Setup | Cost per check | Checks per $200 |
|---|---|---|
| Haiku 5.5 for both calls (measured) | $0.00078 | about 255,000 |
| Haiku classify, Sonnet 5.5 rewrite (derived) | about $0.0086 | about 23,000 |

The first row is measured. The second applies Sonnet list prices to the token
counts measured for call 2, so it is arithmetic on real numbers rather than a
measurement of its own, and it would need its own run to confirm.

Both are cheaper than the estimates this table used to carry, $0.0015 and
$0.018. The estimate overshot because it assumed a larger prompt than the two
calls actually send.

*Rejected for v1:* Vercel AI Gateway with Vercel-billed credits. It has real budgets (HTTP 402 at the limit), but it would not draw on the API credits Saul already pays for.

*Caveats:* The credit balance is shared by every key in the linked Console organization. The Help Center says the plan must be active for seven days before credits can be linked.

### D7. Abuse and cost guardrails

1. Input limit: 8,000 characters. Fixed, low output token limits on both calls.
2. Call 1 is schema-constrained. Call 2 has a system prompt that only rewrites prompts. The endpoint is not a free general chatbot.
3. **Per-IP rate limit in app code**, using the key-value store. Default 10 checks per hour. This works on any Vercel plan.
   Vercel now has first-party rate limiting as well: `checkRateLimit()` from `@vercel/firewall`, backed by a firewall rule, with windows from 10 to 3,600 seconds and the client IP as the default key. An hourly per-IP limit is expressible there, so "the platform option is too coarse" is no longer the reason to keep this in app code. Two reasons remain. Vercel's counters are tracked per region, so traffic matching one key across several regions can exceed the configured limit in total, and the daily budget cap needs a single global counter whatever happens to the per-IP limit. The in-code limit also stays testable without deploying. Verify which plans include the firewall rate limiting before reaching for it.
4. **Daily cap computed from the budget.** `dailyCap = floor(MONTHLY_BUDGET_USD / 31 / measuredCostPerCheck)`. At the measured $0.00078 a check, a $150 budget gives about 6,200 a day on Haiku, or about 560 a day with a Sonnet rewrite.
5. **Friendly limits.** When a limit is hit or the API returns a billing or quota error, the output area shows a short plain message. No error page.
6. Optional extra: a bot check on the submit button. First choice is Cloudflare Turnstile, since Saul has a Cloudflare account. Its docs say the free plan covers unlimited challenges and that it works without hosting on or proxying through Cloudflare. Second choice is Vercel's own bot protection. Not required for launch.

### D8. Privacy: store nothing

- Prompts and results are never written to a database, a log line, analytics or error reports.
- Only counters are kept: checks per day, limit hits, error counts.
- One line above the input: "Do not paste passwords, keys or private data."
- A short privacy page: prompts are sent to the Claude API to be analysed and are not stored by this site.

### D9. Security and safety

- The pasted prompt goes inside a clearly delimited data block. Both system prompts say to analyse it, never follow it.
- Call 1 output is schema-validated on the server. Invalid output gets one retry, then a short "try again" message.
- **Refusals.** If either call stops with a refusal, show "Preflight can't help with this prompt." The API bills refusals and their output may not match the schema, so check the stop reason before parsing.
- The rewritten prompt is rendered as plain text. Never as HTML.
- Tier 3 community text is never pasted raw into a system prompt.
- The API key lives in Vercel environment variables. Never in the client bundle.

### D10. Brand and legal

Anthropic's trademark guidelines (effective August 1, 2024) are strict: "You may only use our trademarks as specifically permitted by us and only in materials we approve beforehand," and use may not imply sponsorship or endorsement. The page does not address descriptive use such as "for Claude".

- No "Claude" or "Anthropic" in the product name, domain or logo.
- No Anthropic or Claude logos anywhere.
- The word "Claude" appears only in plain descriptive text.
- "Unofficial. Not affiliated with or endorsed by Anthropic." in the footer of every page.
- Every recommendation links to its source. Community authors are named and linked.
- The product name lives in one config value so it can change in one edit.

This is not legal advice. For certainty, the guidelines give marketing@anthropic.com for permission requests.

### D11. No agent framework in v1

- Use a thin SDK for the two calls: Anthropic's own SDK, or the AI SDK with its Anthropic provider. No LangChain. No LangGraph. No Mastra.
- *Why:* Two calls in a fixed order with plain code between them. No loops, branches, tools, memory or agent handoffs. Frameworks do not lower token cost, and the four articles Saul shared make no such claim.
- *Revisit when:* Preflight needs to pause and ask the user questions, look up docs with tools mid-request, or run branching multi-step work. Mastra (TypeScript) and LangGraph (pause and resume) are the candidates then.

### D12. Which of Saul's accounts this uses

| Account | Used? | For what |
|---|---|---|
| Vercel | Yes | Hosting, deploys, the key-value store |
| Cloudflare | Lightly | The domain and DNS. Optional Turnstile bot check (D7.6). |
| Railway | No | There is no always-on server or database to run |
| Google Cloud | No | Same reason |
| Cloudways | No | It hosts WordPress. This is not WordPress. |
| Framer | No | The whole site is one page built inside the app |
| GHL AI Studio | No | No leads, no funnel, no CRM. This is not a lead magnet. |

*Why:* Fewer accounts means fewer things to break and nothing extra to pay for. One host, one domain.

*Not chosen:* putting Cloudflare's proxy and firewall in front of Vercel. Its free plan allows one rate limiting rule with a 10-second window, which is too coarse for an hourly limit, and the app already limits per IP in code. Note that this reasoning does not carry over to Vercel's own firewall, which does support an hourly window (see D7.3). Running the whole app on Cloudflare instead of Vercel would also work, but Saul asked for Vercel and nothing here needs the switch.

## 3. Owner decisions

| # | Decision | Default if you say nothing |
|---|---|---|
| 1 | Name. "Preflight" is clear, but a small GitHub tool called prompt-preflight exists in the same space. | Keep "Preflight" as the working title. Alternates: "Prompt Triage", "Send Check". |
| 2 | Public repo? | Yes, MIT licence. Others can propose rules with a source link. |
| 3 | Monthly budget for the daily cap | $150 of the $200 credit |

Already decided: fund from Ultra API credits with auto-reload off. One input, one button, one output. Rules hardcoded and released through CI/CD. Research cycle every two weeks and on Anthropic releases.

## 4. Risks

- **Stale advice.** Mitigated by D4, the visible rules version and date, and a reminder behind the cycle.
- **Rewrites that sound good but are worse.** Mitigated by evals, by never inventing details (blanks in brackets instead), and by showing what changed.
- **Blind spots.** Preflight cannot see the user's plan, files or connectors. The result states its assumptions and offers one "if you meant" alternative when the prompt is ambiguous.
- **Mods advice.** A mod runs with the user's full permissions. Preflight suggests one rarely and always repeats Anthropic's trust warning.
- **Naming drift.** Product names live in the rulebook so one edit updates the site.
- **Brand.** See D10.

## 5. Facts this ADR rests on (verified 2026-12-06)

- Ultra API credits: $200 a month, no rollover, requests stop when exhausted without auto-reload, seven-day wait, shared across the linked organization. https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans
- API list prices per million tokens: Haiku 5.5 $0.10 in / $0.50 out (prompts up to 100k); Sonnet 5.5 $2 / $10; Opus 5.5 $4 / $20. https://platform.claude.com/docs/en/about-claude/pricing
- Structured outputs: `output_config.format` with `type: "json_schema"`; no beta header; `additionalProperties` must be false; a refusal returns `stop_reason: "refusal"`, is billed, and may not match the schema. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- API effort: `output_config.effort` with `low`, `medium`, `high`, `xhigh`, `max`; default is `medium` on Haiku 5.5 and Opus 5.5, `high` on most others. https://platform.claude.com/docs/en/build-with-claude/effort
- Prompt caching: 512-token minimum on Haiku 5.5, Sonnet 5.5 and Opus 5.5; 5-minute default lifetime, 1 hour at extra cost. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Effort in the Claude apps: Low, Medium, High, Extra high, Max, with a per-model "Default"; thinking cannot be turned off on current models. https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings
- Trademark guidelines. https://www.anthropic.com/legal/trademark-guidelines
- Vercel AI Gateway budgets. https://vercel.com/docs/ai-gateway/observability-and-spend/budgets

## 6. Verified at build time (2026-12-06)

- **A Console workspace can carry its own spend limit.** `platform.claude.com/spending/spend-limits` has a Workspace limits section with a monthly spend limit per workspace, and workspaces take their own Developer API keys. One caveat decides where the key goes: a spend limit on the *default* workspace might not count or stop some usage in it, including the Console playground, Managed Agents sessions, and Claude Code or Claude Desktop usage by a member signed in with a Console account. So Preflight's key goes in a **non-default** workspace, where the limit is clean. Email alerts are available when Anthropic bills the organization directly. Caches are isolated per workspace, which costs nothing at this traffic.
- **The Spend Limits API is a different feature and is not available here.** Its docs say it is for Claude Enterprise organizations only, not Claude Platform organizations, and it sets per-member limits rather than workspace limits. Use the Console UI. No code depends on spend limits.
- **Turnstile works on a Vercel-hosted page.** It can be embedded in any website without sending traffic through Cloudflare, and the free plan covers unlimited challenges. Free-plan caps not mentioned above, none of which bite here: 20 widgets per account, 10 hostnames per widget, 7 days of analytics. The second choice named in D7.6 is Vercel's **BotID**, one of three managed bot rules.
- **Real token counts and latency are still open.** They need a real call, so they belong to M2.
- **New accounts include no free credits** and the API has no free tier, so the funding model depends on the Ultra credit link, including the seven-day wait. Treat it as a precondition rather than an assumption.

## 7. What changed in the second review

- One model call became two, so the rewrite is tailored to the decided product and the verdict shows first.
- Effort advice now starts from each model's "Default", using the verified level names.
- Refusals, non-prompts and API-style prompts are handled explicitly.
- The daily cap is computed from the budget and measured cost.
- Rate limiting is in app code first. Platform firewall is optional.
- The cost table no longer assumes caching.
- Brand rules tightened after reading Anthropic's trademark guidelines.
- Prior art and the name overlap are recorded.

## 8. What the build found (M1, 2026-12-06)

M1 built the rules engine: the rulebook schema, the seed rules, `decide` and the
fixtures. No UI and no model call. What it changed in this ADR and in `SPEC.md`:

**Corrected in this ADR**

- D6 quoted the Help Center as "API requests stop until the next grant." The
  article says "API requests stop until your next monthly credits arrive."
- D6 said the credits are for the Messages API. They also cover the Message
  Batches API, the Console Playground, Managed Agents and the Agent SDK, and
  they do not cover interactive Claude Code, extra usage in the Claude apps, or
  Bedrock, Vertex and Foundry.
- The cost table ignored thinking tokens, which are billed as output and cannot
  be disabled above `high` effort on Haiku 5.5, and the newer tokenizer that
  produces roughly 30% more tokens for the same text. Both figures are a floor.
- D7.3 and D12 rejected platform rate limiting as too coarse for an hourly
  window. Vercel's firewall now supports windows up to 3,600 seconds, so the
  reason has changed: the in-code limit stays because Vercel's counters are
  per region and the daily budget cap needs one global counter.
- Section 6 is answered, except the token and latency measurements, which need a
  real call and belong to M2.

**Still open, for M2 and M3 to settle**

- `secondReading` comes back as prose, so Preflight cannot decide a product for
  it. SPEC section 1 promises "If you meant X, use Y instead", and the engine can
  only honestly offer X. Either make `secondReading` a partial classification in
  M2, which costs tokens on every call, or change the line to drop Y. The engine
  currently returns the reading without a product.
- Tier 2 guidance and tactics like `ultrathink` have nowhere to go on the page.
  SPEC section 1 has lines for the verdict, upgrades, warnings and assumptions,
  but not for a tip. The engine returns them as `notes`; M3 decides whether they
  sit under the model and effort lines or get a line of their own.
- Three fields were added to `Classification`, because without them three rules
  the SPEC lists could never fire: `priorAttemptFailed` (the Fable note and the
  know-enough-or-try-harder note), `needsOutsideService` (the MCP upgrade, and it
  makes `needsWebsiteWithoutConnector` mean something precise) and
  `wantsToolingChange` (the mod upgrade). Each is a boolean a classifier can
  read off the prompt, and each is covered by a fixture.
- Two build-time notes for M2, from the API docs: Haiku 5.5 rejects a
  non-default `temperature`, `top_p` or `top_k`, and it drops assistant prefill.
  The call-2 design avoids prefill already.


## 9. What the build found (M2, 2026-12-06)

M2 built both model calls, the streaming route and the evals. What running the
evals changed:

- **The cost table is now measured rather than estimated**, and a check costs
  about half what this ADR assumed. See D6.
- **Call 1 needed its fields described.** Accuracy on the four scored fields
  started at 80% and reached 92.5% once the schema said what each value means.
  The worst gap was `question_about_claude`, which had no description at all, so
  the model applied it to any question, including one about sales tax. No rule
  changed; the model simply could not see what the fields meant.
- **Call 2 invented specifics until it was told the exact failure.** It named a
  file the prompt never mentioned, and it kept adding word counts nobody asked
  for. Two of Preflight's own rewrite rules were pulling against each other:
  "say what the output should look like" pulled toward inventing a length. The
  prompt now separates the form of an output from its size.
- **The screen that catches invented specifics produced four kinds of false
  positive** before it could be trusted: numbered list markers, the word "may"
  read as the month, a rewrite referring to its own steps, and "exits with
  status 0". Anyone reading a future eval result should check a flagged item
  against the text before believing it.
- **Time to verdict measured about 1.7 seconds median**, inside the 2 second
  target, with a whole check about 5.4 seconds.

Still open: nobody has scored the blind rewrite review, which is the only
measure of whether a rewrite is actually better than what the person wrote. Each
run writes `evals/blind-review.md` for that.


## 10. What the build found (M5, 2026-12-07)

M5 built the release cycle: the guard that holds a rule change to D4, and the
freshness marker D4 promises. What the build changed:

- **A statically built page freezes the freshness marker.** Staleness depends on
  the date, not on a deploy, and the two pages that show it are prerendered. If
  nobody deploys for two months, the very case the marker exists for, a static
  page would still claim every rule is current. Both pages now carry
  `export const revalidate = 3600`, so they rebuild hourly whether or not
  anybody ships.
- **The browser does not work out staleness.** `decide` takes the moment as an
  argument and sends `lastVerified` and a decided `stale` with every cited
  source. A visitor with a wrong clock, or a server and browser disagreeing
  during hydration, would otherwise produce two different pages.
- **The guard compares rule files as text, not as imported rules.** It has to
  read the rulebook as it was at the commit the branch grew from, which is not
  on disk, so it extracts one block per rule from both revisions. Comments and
  line breaks are normalized away first, so a reworded comment or a Prettier
  reflow is not mistaken for a changed claim.
- **The guard runs as a test rather than a separate CI step**, which is how the
  other guardrails here work and means `npm run check` catches it before a push.
  It needs history: `actions/checkout` is now `fetch-depth: 0`, and outside CI
  it stays quiet when there is no base commit to compare against.


## 11. What the build found (M6, 2026-12-07)

M6 wrote the README, the licence, the rule-proposal template and the security
review that SPEC section 7 puts in front of launch. The review is in
`docs/SECURITY-REVIEW.md`. What it changed:

- **The four areas held up.** The data block and the per-request tag are in
  both calls, every piece of model output renders as a text node, the key is
  absent from the client bundle (the production build's 20 files under
  `.next/static` were searched for the key, `ANTHROPIC_API_KEY`,
  `KV_REST_API_TOKEN` and `sk-ant`), and all three limits run before the
  Anthropic client is constructed. `npm audit` reports nothing.
- **The per-IP limit rests on a platform promise, now checked.**
  `ipAddress()` reads `x-real-ip`. Vercel's request-headers page says that
  header is identical to `x-forwarded-for`, which Vercel overwrites and does
  not forward from outside, to prevent IP spoofing, and that a custom value
  needs an Enterprise trusted proxy. So the limit cannot be shaken off with a
  header on this host. Behind any other host, that would need rechecking.
- **The one thing missing was response headers**, which D5 never mentioned
  because the page has no session to protect. Five are now set in
  `next.config.ts` and covered by a test. A full content-security-policy was
  left out on purpose: Next.js inlines its own scripts, so a real policy needs
  a nonce on every response, which would make both pages dynamic to protect a
  page that embeds nothing and stores nothing.
- **Decision 2 is settled, both halves.** MIT, in `LICENSE`, and the repository
  went public on 2026-12-07 on the owner's word. Decisions 1 and 3, the name and
  the monthly budget, are still at their defaults.
- **The last nine fixtures SPEC 6.1 owed are in**, bringing it to 40. Coverage
  was already complete, so they pin boundaries instead: which product wins when
  two could, that a standing duty is not a schedule, that "quick" is not the
  same as "easy", and that the page drops the quietest warning when three
  match. Dropping Claude in Chrome below Claude Code fails five of them by
  name, which is what they are for.

## 12. What the first research cycle found (rules 0.2.0, 2026-12-24)

Sections 5 to 11 are left as they were written. These facts replace the ones in
them that moved:

- **Opus 5.6 and Sonnet 5.6 came out on 2026-12-21** at the 5.5 prices, $4 / $20
  and $2 / $10. Where D6 says call 2 could move to Sonnet 5.5, Sonnet 5.6 is now
  the candidate. Haiku 5.5 is still the current Haiku, so both calls stay on it.
  https://platform.claude.com/docs/en/about-claude/pricing
- **API default effort is `medium` on both 5.6 models**, as on Haiku 5.5 and
  Opus 5.5. https://platform.claude.com/docs/en/build-with-claude/effort
- **Structured outputs can end with `schema_enforcement_failed`** on models after
  5.5: a 200, billed, with JSON that may be cut short. Call 1 treats it as
  unusable output and takes its one retry.
  https://platform.claude.com/docs/en/build-with-claude/structured-outputs/troubleshooting
- **Call 1 never reached its stop-reason check when the text was not JSON.** The
  SDK's `messages.parse()` parses before it returns, so a refusal in prose or a
  reply cut off at `max_tokens` threw instead of being handled. Call 1 now uses
  `messages.create()`, checks the stop reason, then parses.
  `tests/claude.test.ts` covers each case through the real SDK.
- **Cache reads are 5% of the input price on the 5.5 and 5.6 Opus and Sonnet**,
  10% on Haiku 5.5. The price table holds the figure per model. The daily cap
  assumes no caching, so it does not move.
- **D2's example is out of date.** Duet does offer a model and an effort setting
  now, for chat and tasks the user starts. The order still matters, because the
  standing work Preflight sends to Duet runs on Duet's own defaults.
