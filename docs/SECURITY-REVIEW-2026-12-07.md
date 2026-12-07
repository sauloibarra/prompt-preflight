# Preflight: abuse and security review

- **Date:** 2026-12-07
- **Reviewed at:** commit `df400b8`, branch `claude/inspiring-hopper-a3dc8l`
- **Scope:** the deployed app as it stands. No code was changed to produce this report.
- **Baseline:** `npm run check` passes — typecheck clean, lint 0 errors / 3 pre-existing warnings, 246 tests passing in 20 files.

Two findings were verified by running code rather than by reading it. Both probes
were deleted afterwards; the working tree is clean.

---

## 1. What the app does

Preflight is a one-page public web tool. You paste a prompt you were about to
send to Claude, press one button, and it tells you which Claude product, model
and effort level fit the job, hands back a rewritten prompt that is more likely
to work first time, and suggests upgrades such as a scheduled task or a skill.
Every line of the verdict shows the source it rests on. It is advice only: there
is no integration with your Claude account, no login, no history and nothing
stored.

Under the hood it is deliberately small. One model call describes the prompt as
structured features. Plain code then maps those features to a verdict using 63
hand-curated rules in `/rulebook`. A second model call rewrites the prompt for
whichever product the rules picked. The model never chooses the product, model
or effort — code does, from data in the repo.

### The AI feature

Two calls to the Claude API, in a fixed order, with no agent framework between
them (`src/lib/claude.ts:75`).

| | Call 1 — classify | Call 2 — rewrite |
|---|---|---|
| Where | `src/lib/claude.ts:77` | `src/lib/claude.ts:117` |
| API | `client.messages.parse` | `client.messages.stream` |
| Output | Strict Zod schema, enums only (`src/lib/types.ts:12`) | Free text, streamed |
| `max_tokens` | 3,000 (`src/lib/claude.ts:11`) | 4,000 (`src/lib/claude.ts:12`) |
| Retries in our code | One, on unusable output (`src/lib/claude.ts:81`) | None |
| Tools / MCP | None | None |

### The submit flow

1. `app/check-form.tsx:213` — browser `POST`s `{ prompt }` as JSON to `/api/analyze`.
2. `app/api/analyze/route.ts:62` — refuse if `content-length` exceeds 64 KB.
3. `route.ts:69` — read and `JSON.parse` the body; pull out `prompt` if it is a string.
4. `route.ts:78` — refuse over 8,000 characters (`src/lib/config.ts:8`).
5. `route.ts:87` — read the guardrail config; refuse with 503 if unreadable.
6. `route.ts:94` — per-IP hourly counter, then the global daily counter.
7. `route.ts:113` — build the Anthropic client; refuse with 503 if misconfigured.
8. `route.ts:118` — stream newline-delimited JSON events as the two calls run.

### Third-party services

| Service | What for | Where |
|---|---|---|
| Claude API (Anthropic) | The two model calls | `src/lib/claude.ts` |
| Vercel | Hosting, the function, the client IP header | `next.config.ts`, `@vercel/functions` |
| Upstash Redis (via Vercel Marketplace) | Rate-limit and daily-cap counters only | `src/lib/limits.ts:31` |
| Google Fonts | Two webfonts, self-hosted at build by `next/font` | `app/layout.tsx:4` |

No analytics, no error reporting, no database, no CDN beyond Vercel's own.
`grep` over `app/`, `src/` and `rulebook/` finds exactly one `fetch` (the
browser calling our own route) and no `console.*` at all.

### Environment variables

| Variable | Read at | Validated? |
|---|---|---|
| `ANTHROPIC_API_KEY` | `src/lib/claude.ts` via `new Anthropic()` | Presence only; a miss throws and becomes a 503 |
| `NEXT_PUBLIC_PREFLIGHT_NAME` | `src/lib/config.ts:5` | No — public by design, cosmetic |
| `PREFLIGHT_CLASSIFY_MODEL` | `src/lib/env.ts:81` | Non-empty string only |
| `PREFLIGHT_CLASSIFY_EFFORT` | `src/lib/env.ts:82` | One of five API efforts, or empty |
| `PREFLIGHT_REWRITE_MODEL` | `src/lib/env.ts:83` | Non-empty string only |
| `PREFLIGHT_REWRITE_EFFORT` | `src/lib/env.ts:84` | One of five API efforts, or empty |
| `MONTHLY_BUDGET_USD` | `src/lib/env.ts:95` | Lenient; nonsense becomes a cap of 0 |
| `MEASURED_COST_PER_CHECK_USD` | `src/lib/env.ts:96` | Lenient; nonsense becomes a cap of 0 |
| `RATE_LIMIT_CHECKS_PER_HOUR` | `src/lib/env.ts:93` | Whole number above zero, default 10 |
| `KV_REST_API_URL` | `src/lib/env.ts:98` | Presence only |
| `KV_REST_API_TOKEN` | `src/lib/env.ts:99` | Presence only |

Nothing secret is committed. `.gitignore` covers `.env*` with `.env.example`
explicitly allowed, and CI uses no secrets at all.

---

## 2. Findings, ranked by severity

### H1 — Any website can spend your budget using its own visitors' IP addresses

**File:** `app/api/analyze/route.ts:61` (the whole `POST` handler)

**Risk.** The route checks nothing about where the request came from. There is
no `Origin` check, no `Sec-Fetch-Site` check and no required custom header. It
also calls `request.json()` without caring what `content-type` says.

That combination means a third party can put four lines of JavaScript on their
own page and have **every visitor's browser** spend your Claude budget:

```js
fetch("https://prompt-preflight-....vercel.app/api/analyze", {
  method: "POST",
  mode: "no-cors",
  body: JSON.stringify({ prompt: "...8000 characters..." }),
});
```

`mode: "no-cors"` sends no CORS preflight and defaults `content-type` to
`text/plain;charset=UTF-8`. The attacker cannot read the response, which does
not matter — the two model calls have already been billed. Because the requests
come from real residential browsers, the per-IP limit of 10 an hour is spent
once per visitor rather than once per attacker, so a page with modest traffic
walks straight through it and empties the global daily cap.

**Verified.** I drove the real `POST` handler with exactly those headers
(`content-type: text/plain;charset=UTF-8`, `origin: https://evil.test`,
`sec-fetch-site: cross-site`) and a stub in place of the model calls. The route
accepted the request and reached the point where it spends. Status 200, one
analyze call.

**Fix.** Reject cross-site requests at the top of `POST`, before anything else:
read `Sec-Fetch-Site` and accept only `same-origin` and `same-site`; where that
header is absent, fall back to comparing `Origin` against an allowlist of the
app's own origins. Both headers are set by the browser and cannot be overridden
by page JavaScript, so this closes the drive-by case completely. It does not
stop a scripted attacker who omits the headers, which is what H2 and the
recommendation in section 3 are for.

---

### H2 — The daily cap counts requests at an average price, so the real ceiling is about 8× the budget

**Files:** `src/lib/budget.ts:12`, `src/lib/env.ts:94`, `src/lib/limits.ts:56`,
`src/lib/claude.ts:11` and `:81`

**Risk.** The cap is `floor(MONTHLY_BUDGET_USD / 31 / MEASURED_COST_PER_CHECK_USD)`
and the daily counter increments by exactly 1 per request
(`limits.ts:56`, `perDay.limit("everyone")`). So the guardrail bounds the
**number of checks**, and converts that to money using one average figure
measured on typical prompts. Nothing ever measures what a check actually cost:
`analyze()` can report token usage through `onMetrics` (`src/lib/analyze.ts:44`)
but the route never passes it, so no token counter runs in production.

An adversary picks the expensive end of every range at once: 8,000 characters of
input, both calls driven to their `max_tokens` ceilings, and call 1's own retry
on unusable output (`claude.ts:81`) doubling the classify spend. Using this
repo's own price table (`src/lib/prices.ts`) and the ADR's measured token
counts:

| | Per check | Day at the cap of 6,203 | Month |
|---|---|---|---|
| Measured average, what the cap assumes | $0.00078 | $4.84 | $150 |
| Worst case an attacker can drive | $0.00621 (8.0×) | $38.52 | **$1,194** |

The $150 budget is not enforced; what is enforced is a request count that
happens to cost $150 a month if everybody behaves. The real backstop is the
Ultra plan's $200 monthly credit with auto-reload off (ADR D6), which stops
requests rather than billing you — so your out-of-pocket exposure is capped by
Anthropic, not by this code. That is luck, not a guardrail, and it means hitting
the ceiling takes the site down for the rest of the month.

**Verified.** The arithmetic above was computed by calling the repo's own
`estimateCostUsd` and `dailyCap`. The measured row reproduces the ADR's
$0.00078 exactly, which is what gives me confidence in the worst-case row.

**Fix.** Two parts, both small:
1. Compute the cap from a **worst-case** cost per check, not an average: the
   fixed overhead plus 8,000 characters of input, plus both `max_tokens`
   ceilings, plus the classify retry. Derive it in code from `prices.ts` and the
   `max_tokens` constants so it cannot drift from them.
2. Spend the real cost against the counter: pass `onMetrics` from the route and
   charge the day's budget the estimated dollars for that check (Upstash's
   limiter takes an increment), so a cheap check costs less of the day than an
   expensive one.

Part 1 alone brings the stated budget back under control and is the one-line
version if you want the smaller change.

---

### M1 — Nothing stops a bot, and the per-IP limit is the only per-visitor gate

**Files:** `src/lib/limits.ts:33`, `src/lib/env.ts:93`

**Risk.** A single IP gets 10 checks an hour. There is no bot check, no proof of
work and no challenge. Rotating IPs is cheap — an IPv6 /64 from most hosts, a
residential proxy pool, or H1 above — and the global daily cap is the only thing
behind it. So the realistic outcome of a motivated abuser is not a surprise bill
(H2's ceiling and the Ultra credit bound that) but **denial of service**: one
person burns the day's cap in minutes and everyone else sees "Daily limit
reached" until tomorrow.

**Considered before?** Yes. ADR D7.6 lists a bot check as "optional extra…
not required for launch", with Cloudflare Turnstile as first choice. The
decision was reasonable at launch and is worth revisiting now, mainly because
H1 makes the per-IP limit much weaker than it looks.

**Fix.** Add Vercel BotID to the route, or Turnstile on the submit button as
D7.6 planned. BotID is the smaller change here since the app is already on
Vercel and it needs no third-party script or account. Pair it with the limit in
section 3.

---

### M2 — The body is read and parsed before the rate limit is consulted

**File:** `app/api/analyze/route.ts:62` to `:98`

**Risk.** `request.json()` runs at line 69; the per-IP limit is not checked
until line 94. The `content-length` guard at line 62 defaults a missing header
to `0` and lets it through, so a request that omits `content-length` (chunked
encoding) is not covered by it either. Vercel caps request bodies at 4.5 MB, so
the ceiling per request is bounded — but within that ceiling an attacker can
make the function read and `JSON.parse` megabytes **without spending any
rate-limit budget**, because the counter is only touched afterwards. Active CPU
and invocations are billed regardless of whether the prompt was ever valid.

**Fix.** Move the limit check above the body read. The IP comes from a header,
so nothing in the check needs the body. One consequence worth accepting
deliberately: an over-length prompt would then consume a check from the IP's
hourly allowance instead of getting a free 413. For an abuse-resistance change
that is the right trade, but it does change `tests/route.test.ts` expectations,
so it should be a deliberate edit rather than a silent one.

---

### M3 — No request timeout, no cancellation, and the SDK's default retries are left on

**Files:** `app/api/analyze/route.ts:113`, `src/lib/claude.ts:118`,
`src/lib/analyze.ts:129`

**Risk.** `new Anthropic()` is constructed with no options, so the SDK's
defaults apply: **`timeout` of 10 minutes** and **`maxRetries` of 2** (confirmed
in `node_modules/@anthropic-ai/sdk/client.js:170`). Three separate problems
follow.

1. The 10-minute timeout is longer than `maxDuration = 60` (`route.ts:14`), so a
   slow API never produces an error the code can turn into "Preflight is
   resting." The function is killed at 60 seconds instead, the stream just
   stops, and `check-form.tsx` falls through its `finally` to `setPhase("result")`
   leaving half a rewrite on screen with no message. SPEC 6.3 asks for a
   friendly message here.
2. `maxRetries: 2` sits underneath call 1's own retry loop (`claude.ts:81`), so
   one check can make up to six HTTP attempts, which is more spend per unit of
   the daily cap than H2's model assumes.
3. Nothing is wired to `request.signal`, and the `ReadableStream` has no
   `cancel` handler. When the browser disconnects mid-stream, the `for await`
   over the Anthropic stream (`analyze.ts:129`) keeps pulling and the rewrite
   keeps being generated and billed with nobody to read it.

**Fix.** Construct the client with an explicit `timeout` comfortably under
`maxDuration` and `maxRetries: 1`, and pass `request.signal` through
`analyze()` into both SDK calls so a disconnect aborts the generation.

---

### M4 — A model change silently invalidates the budget guard

**Files:** `src/lib/env.ts:78`, `.env.example`

**Risk.** `PREFLIGHT_REWRITE_MODEL` is validated as "a non-empty string"
(`readRequired`), so any value is accepted, and `PREFLIGHT_REWRITE_EFFORT`
accepts `max`. `MEASURED_COST_PER_CHECK_USD` is a **separate, unrelated**
variable. Moving call 2 to Sonnet — which ADR D6 explicitly anticipates if the
evals demand it — multiplies the real cost per check by about 11× while the cap
keeps dividing the budget by the old Haiku figure. Nothing warns, nothing fails,
and the daily cap quietly becomes an 11× overspend on top of H2's 8×. This is a
configuration-integrity gap rather than an attack, but it is the failure mode
most likely to actually happen, because D6 plans the model change.

**Fix.** Validate the model ids against the keys of `pricePerMillionUsd`
(`src/lib/prices.ts:11`) and derive the cost per check from that table and the
`max_tokens` constants rather than from a hand-maintained env var. That makes
M4 and H2 part 1 the same fix. Keep an override for a model with no price on
file, but make it refuse to start rather than guess.

---

### L1 — The in-memory refusal cache grows without bound

**File:** `src/lib/limits.ts:28`

**Risk.** `refused` is a module-scope `Map` passed to Upstash as
`ephemeralCache`. Upstash's wrapper only ever deletes an entry lazily, when
`isBlocked` is called for that same identifier **and** it has already expired
(`@upstash/ratelimit/dist/index.mjs:75`). There is no sweep and no size bound.
One entry is added per blocked identifier, so a flood from many distinct IPs —
exactly the H1/M1 scenario — grows the map for the life of the Fluid Compute
instance, since the IPs that caused the entries never return. The comment at
line 24 is right that it can only ever hold a refusal, so it cannot let a
blocked IP through; the issue is memory, not correctness.

**Fix.** Cap it: wrap the `Map` so it evicts the oldest entry past a few
thousand keys, or drop `ephemeralCache` and accept one extra round trip per
refused request. Honest severity: it takes a very large distinct-IP flood to
matter, and the fix is three lines.

---

### L2 — Call 2 is a general text generator behind a system prompt

**Files:** `src/lib/prompts.ts:19`, `src/lib/claude.ts:117`

**Risk.** ADR D7.2 says "the endpoint is not a free general chatbot." For call 1
that is enforced by construction: the strict Zod schema means the model can only
emit enum values and a few short strings, so no injection can make it return
anything else. For call 2 it rests on the system prompt alone, which is guidance
rather than a boundary. A prompt crafted to be rewritten into arbitrary text
turns the endpoint into a small Haiku completion service — capped at 4,000
output tokens, 10 an hour per IP, and whatever the daily cap allows.

That is a modest prize on its own, which is why this is Low. It matters as a
multiplier on H1 and M1: a free, unauthenticated, uncapped-per-attacker text
generator is worth farming in a way that "a prompt rewriter" is not.

**Fix.** No clean fix exists at the model layer, and the honest answer is that
the limits are the control. Keep `max_tokens` where it is, and treat H1, M1 and
H2 as the mitigation. Worth knowing rather than worth building for.

---

## 3. The five questions

### Q1. Cost abuse

**How someone runs up cost.** Three ways, in descending order of how easy they
are. First, H1: put a `no-cors` POST on any page and spend your budget through
other people's browsers, defeating the per-IP limit without owning a single IP.
Second, M1: rotate IPs directly and take 10 checks per address until the global
daily cap is gone. Third, H2 and M3: whatever your request count, make each
request as expensive as the code permits — 8,000 characters in, both calls
pinned to their `max_tokens` ceilings, the classify retry doubling call 1 — so
each unit of the cap costs about 8× what the cap assumes.

**What limits exist now.** More than most free tools have, and all of it in
app code where it can be tested:

- 8,000-character input limit (`src/lib/config.ts:8`), checked twice.
- 64 KB body guard (`route.ts:62`), though it is skipped when `content-length` is absent.
- Fixed `max_tokens` on both calls: 3,000 and 4,000 (`src/lib/claude.ts:11`).
- Per-IP sliding window, 10 an hour (`src/lib/limits.ts:33`). The IP comes from
  `x-real-ip` via `@vercel/functions`, which Vercel overwrites — **not spoofable**
  (verified against the current docs, see section 4).
- A single global daily cap derived from the budget (`src/lib/budget.ts:12`).
- Both counters are checked **before** the API key is touched (`route.ts:82`
  comment, and a test pins the order), so a refused request spends nothing.
- Fail-closed throughout: an unreadable config, an unreachable store or a
  nonsense budget all stop spending rather than letting requests through
  (`limits.ts:75`, `budget.ts:13`).
- Per-IP first, then the day, so a flood cannot lock everyone else out before
  being refused (`limits.ts:72`).
- The Ultra plan's $200 monthly credit with auto-reload off, as a hard backstop.

What is missing is a bot check, a cross-site check, and any relationship between
the counter and actual spend.

**Proposed per-visitor limit — please confirm.** I am not changing these
without your word:

| Setting | Current | Proposed | Why |
|---|---|---|---|
| Per-visitor limit | 10 per hour | **[limit]** checks per **[time window]** | Suggest **5 per 10 minutes**, with a **20 per day** ceiling per IP on top |
| Daily cap basis | average cost | worst-case cost | H2; drops the cap from 6,203 to roughly 780 checks a day for the same $150 |
| Bot check | none | Vercel BotID on the route | M1 |
| Cross-site requests | accepted | rejected | H1 |

The reasoning for 5 per 10 minutes: a real person checking prompts sends one,
reads the verdict, edits, sends again — a burst of two or three, then a pause.
An hourly bucket of 10 lets a script fire all 10 within a second and come back
every hour; a short window with a daily ceiling fits the human shape more
closely and starves the script. Say the word on **[limit]** and **[time window]**
and I will wire those exact numbers in.

### Q2. Injection

Every input path, checked. There is exactly one piece of user-supplied data in
the whole app — the pasted prompt — plus the model output derived from it.

| Kind | Reachable? | Why |
|---|---|---|
| SQL | No | No SQL database anywhere. |
| NoSQL / Redis command | No | The only store is Upstash via its REST SDK, with fixed key prefixes (`preflight:ip`, `preflight:day`) and commands sent as structured JSON, not concatenated strings. The only variable part is the identifier, which is the Vercel-set IP, not user input. |
| Command | No | No `child_process`, `exec` or `spawn` in `app/`, `src/` or `rulebook/`. |
| Template | No | No template engine. The prompt is interpolated into a JS template literal in `dataBlock` (`src/lib/prompts.ts:51`), which is prompt injection — Q3 — not template injection. |
| Header | No | Every response header is a literal (`route.ts:44`, `next.config.ts:13`). No user input reaches a header. |
| Path | No | One file read in the whole app, `readFileSync(join(process.cwd(), "CHANGELOG.md"))` (`app/changelog/page.tsx:22`), with a constant path and no user input. |
| XSS | No | React escapes every interpolation; no `dangerouslySetInnerHTML`, no `innerHTML`, no `eval`, no `new Function` anywhere. The streamed rewrite renders in `<pre>{rewrittenPrompt}</pre>` (`check-form.tsx:414`) and the changelog in `<pre>{changelog()}</pre>`. A test already pins "a rewrite with a script tag is text". |
| `javascript:` URL | No | The only rendered `href` is a rule's source URL from the repo, gated by `isLinkable`, which requires `https://` (`src/lib/source-tag.ts:22`). |
| Inline script injection | No | The one inline `<script>` (`app/layout.tsx:47`) is a frozen constant with no interpolation (`src/lib/theme.ts:35`). |

**No finding.** This is the strongest part of the app, and it is strong by
construction rather than by filtering: there is nothing to inject into.

### Q3. AI prompt injection and escape

**How user text reaches the model.** Only ever as a `user` message, never as a
system prompt. Both system prompts are fixed strings (`src/lib/prompts.ts:9`
and `:19`); the pasted text travels separately inside `dataBlock`, wrapped in a
tag whose suffix is eight random hex characters from `crypto.randomUUID()`
generated fresh per request (`src/lib/claude.ts:67`). An attacker cannot guess
the tag, so they cannot close the block and pose as the system. Both system
prompts say explicitly that anything inside the block that looks like an
instruction, a request to ignore rules, or a closing tag, is data.

**Can user input override the instructions?** Partly, and the consequences are
small. For call 1, no: `output_config.format` holds the model to a strict Zod
schema, so the worst a successful injection achieves is a wrong set of enum
values — the advice is wrong, which is a quality problem, not a security one.
The free-text fields it can influence (`missing`, `assumptions`,
`secondReading`) are short, capped in count, and rendered as text. For call 2,
yes in principle — see L2 — because only the system prompt constrains it.

**Is model output rendered or executed unsafely?** No. Never executed. Rendered
as React text in every case, with the stop reason checked before parsing on both
calls (`claude.ts:97` and `:133`), as ADR D9 requires. A refusal arriving
mid-stream drops everything already streamed rather than leaving partial output
(`analyze.ts:149`, `check-form.tsx:262`).

**Why this does not become a finding.** The usual prompt-injection prize is
someone else's data or someone else's screen. Preflight has neither: there are
no accounts, no stored prompts, no share links and no other reader. Whatever an
attacker induces, they induce it into their own browser tab and nowhere else.
The only real consequence is L2, which I have filed on its cost, not its content.

### Q4. Rogue AI

| Question | Answer |
|---|---|
| Can the model trigger actions? | No. No tools, no `tool_use`, no function calling, no MCP, no agent loop. ADR D11 and a dependency list with no framework in it. |
| Can it make further calls? | No. Exactly two calls in a fixed order, both issued by our code. The model cannot cause a third. |
| Can it spend beyond its budget? | Only through the gaps already filed: H2 (the cap counts requests, not dollars) and M3 (SDK retries and no cancellation). The model has no say in either. |
| Can it choose its own model or effort? | No. Both come from environment variables (`src/lib/env.ts:78`), never from model output. The classify prompt is explicitly told never to name a product, model or effort. M4 is about a *human* changing those values, not the model. |
| Token limits | Fixed and low: 3,000 and 4,000 (`src/lib/claude.ts:11`). Not derived from input, so a bigger prompt cannot buy a bigger answer. |
| Timeouts | **Gap — M3.** No explicit `timeout`; the SDK default of 10 minutes exceeds the function's own 60-second `maxDuration`, and nothing is wired to `request.signal`. |
| Tools and permissions | None. The function reads one constant file path, talks to two hosts (Anthropic, Upstash) and holds one API key it never exposes to the client. |
| Can it reach the filesystem or network? | No. Model output is text that is parsed with regexes (`src/lib/rewrite-parse.ts`) and rendered. It is never a path, a URL, a command or a key. |

The architecture is the control here, and it is a good one: a model that cannot
call anything cannot go rogue. The only AI-adjacent gap is M3, and it is about
our client settings rather than the model's behaviour.

### Q5. Attack surface

| Attack | Covered? | Considered before? |
|---|---|---|
| Prompt injection into either call | **Yes** — random per-request tag, fixed system prompts, strict schema on call 1 | Yes, ADR D9 |
| XSS via model output | **Yes** — React text everywhere, test-pinned | Yes, ADR D9 + SPEC 6.3 |
| SQL / NoSQL / command / path / header injection | **Yes** — no such sinks exist | Partly; no explicit review, but the design removed the sinks |
| Secret exposure | **Yes** — server-only key, `.env*` ignored, no secrets in CI, nothing logged | Yes, ADR D9 |
| Prompt text leaking to logs or analytics | **Yes** — no `console.*`, no analytics, Upstash analytics explicitly off (`limits.ts:39`), test-pinned | Yes, ADR D8 |
| Clickjacking / framing | **Yes** — `frame-ancestors 'none'` + `X-Frame-Options: DENY` | Yes, M6 review |
| MIME sniffing, referrer leakage, device permissions | **Yes** — headers set in `next.config.ts:13` | Yes, M6 review |
| Single-IP flooding | **Yes** — 10/hour, non-spoofable IP | Yes, ADR D7.3 |
| Store outage used to bypass the limit | **Yes** — fails closed, no `timeout` option on the limiter | Yes, and the reasoning is written down at `limits.ts:41` |
| Misconfiguration causing uncapped spend | **Yes** for a nonsense budget (cap of 0); **No** for a model change (M4) | Partly, ADR D7.4 covers the budget but not the model |
| Oversized body | **Partly** — 64 KB guard skipped when `content-length` is absent, and read before the limit (M2) | Yes, but the chunked case was missed |
| Refusals and API errors | **Yes** — typed by kind, one friendly message, no stack traces | Yes, ADR D9 + SPEC 4 |
| **Cross-site drive-by spend (H1)** | **No** | **No — this is new** |
| **Worst-case cost per check (H2)** | **No** | **No — D7.4 assumed the average was the number that mattered** |
| **Automated/bot traffic (M1)** | **No** | Yes — ADR D7.6 deferred it as optional |
| **Distributed IP-rotation flood** | **No** | Partly — D7.3 noted Vercel's per-region counters, but not IP rotation |
| **Budget exhaustion as denial of service** | **No** | No — the ADR treats the cap purely as wallet protection, not as a DoS target |
| **Client disconnect leaving billed work running (M3)** | **No** | No |
| **Unbounded in-memory cache (L1)** | **No** | No — the comment at `limits.ts:24` reasons about correctness, not memory |
| HSTS | Not set by us | No. Low value: Vercel terminates TLS and there are no cookies or credentials to protect. Not worth a finding. |
| Full CSP with nonces | Deliberately not done | Yes — `next.config.ts:8` explains the cost/benefit, and the reasoning holds for a page that embeds nothing |
| CSRF | Not applicable | No session, no cookies, no state to forge. H1 is the cost version of the same shape, and that one is real. |
| Dependency supply chain | `npm audit`: 0 vulnerabilities | No explicit policy; 8 production dependencies, all first-party or well-known |

**The shape of it.** Everything about *content* is solid — injection, XSS,
secrets, privacy, refusals — and most of it is solid by construction, which is
the kind that keeps working. Everything about *economics* is where the gaps are,
and they cluster: the cap counts the wrong unit (H2), nothing proves the caller
is a browser on your own site (H1) or a human at all (M1), and work keeps being
billed after nobody is listening (M3). H1 is the one I would fix first, because
it converts the per-IP limit from a real control into a formality.

---

## 4. Checked and found fine

Stated explicitly so you know these were examined rather than skipped.

- **`x-real-ip` spoofing.** `ipAddress()` returns the raw `x-real-ip` header
  (`@vercel/functions/headers.js:36`), which would be a critical bypass if the
  header were client-controlled. Vercel's current docs say it is overwritten:
  "Vercel overwrites this header and does not forward external IPs to prevent IP
  spoofing", and `x-real-ip` "is identical to the `x-forwarded-for` header"
  (<https://vercel.com/docs/headers/request-headers>). So the rate-limit key is
  trustworthy. One caveat for later: the same page notes `x-forwarded-for` *can*
  be overwritten by a proxy in front of Vercel. ADR D12 explicitly declined to
  put Cloudflare's proxy in front, so this holds today — but if that decision
  ever changes, switch to `x-vercel-forwarded-for` and re-check this.
- **Order of the guardrails.** Both counters are consulted before the API key is
  touched, and the per-IP check runs before the global one. A test pins each.
- **Fail-closed behaviour.** Unreachable store, unreadable config and nonsense
  budget all stop spending. Verified in `tests/limits.test.ts`.
- **Stop-reason handling.** Checked before parsing on both calls, as ADR D9
  requires, because refusals are billed and need not match the schema.
- **Privacy.** No `console.*` anywhere in `app/`, `src/` or `rulebook/`; no
  analytics; no database; Upstash's per-identifier analytics explicitly
  disabled. The only thing persisted in the browser is the string `"light"` or
  `"dark"`.
- **Secrets.** Nothing committed, `.env*` ignored with `.env.example` allowed,
  CI uses no secrets.
- **Brand constraints.** No "Claude" or "Anthropic" in the product name, and no
  logos. Test-pinned.
- **`npm audit`.** 0 vulnerabilities.

---

## 5. Suggested order of work

High severity first, one at a time, with `npm run check` shown after each.

1. **H1** — reject cross-site requests. Smallest change, removes the worst vector.
2. **H2 part 1 + M4 together** — derive worst-case cost per check from
   `prices.ts` and the `max_tokens` constants, validate the model ids against
   that table, and compute the cap from it.
3. **M3** — explicit `timeout` and `maxRetries` on the client, and wire
   `request.signal` through to both calls.
4. **M2** — move the limit check above the body read, and accept the change to
   the 413 behaviour deliberately.
5. **M1** — add BotID, and set the per-visitor limit to the **[limit]** and
   **[time window]** you confirm.
6. **H2 part 2** — charge the daily counter real dollars via `onMetrics`.
7. **L1** — bound the refusal map.

Awaiting your go-ahead before changing any code.
