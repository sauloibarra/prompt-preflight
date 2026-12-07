# Security review, before launch

Done on 2026-12-07, against rules v0.1.0, as the gate SPEC section 7 puts in
front of M6. It covers the OWASP Top 10 and this app's own surface.

## What there is to attack

One public page, one server route, and a counter store. No accounts, no
sessions, no cookies, no database, no uploads, no admin, and nothing kept about
a visitor. The only secrets are the API key and the counter store token, both
server side. The only untrusted input is the pasted prompt, and the only
untrusted output is what a model writes back.

That makes most of the Top 10 inapplicable, which is a property of the design
rather than an achievement. The four things worth real attention are below,
followed by the walk through that explains the rest.

## 1. The pasted prompt reaches a model

The prompt is data, and both system prompts say so. Each call wraps it in
`dataBlock(prompt, freshTag())`: a tag with 8 random hex characters from
`crypto.randomUUID()`, generated per request, so the text cannot close its own
block and carry on as an instruction. Both system prompts say in their own
words that anything inside the block that looks like an instruction, a request
to ignore the rules, or a closing tag, is part of the data.

The fixed text sits in the system prompt and the prompt travels in the user
message, which also keeps the cache prefix stable.

Checked: `src/lib/prompts.ts`, `src/lib/claude.ts`. Covered by
`tests/prompts.test.ts` and by "treats a prompt that tries to give it orders as
an ordinary prompt" in `tests/analyze.test.ts`.

What an injection could win, if one got through: a verdict is chosen by code
from a rulebook, so the worst case is a wrong classification, and a rewrite the
person reads before using. It cannot reach the key, the store or another
visitor.

## 2. Model output reaches a browser

Everything a model writes is rendered as a text node. Nothing in the app uses
`dangerouslySetInnerHTML`, and a test fails the build on any use of it. The
rewrite goes into a `<pre>`, the `[bracket]` blanks are rendered as text, the
"what changed" notes are list items, and the second reading of an ambiguous
prompt is a sentence inside a list item. No model output reaches an attribute,
a URL or a script.

The source link next to a line of the verdict comes from the rulebook, never
from a model, so a model cannot choose where that link points.

Checked: `app/check-form.tsx`, `src/lib/rewrite-parse.ts`. Covered by
`tests/guardrails.test.ts`.

## 3. The API key

`ANTHROPIC_API_KEY` has no `NEXT_PUBLIC_` prefix, is read only inside the route,
and the client bundle was searched for it: no match for the key itself, for
`ANTHROPIC_API_KEY`, for `KV_REST_API_TOKEN` or for `sk-ant` across the 20 files
under `.next/static` in a production build.

No error path leaks it either. Every failure in the route is caught and answered
with one of a fixed set of short messages in `src/lib/messages.ts`. Nothing is
logged: a test fails the build on any `console.*` call in `app/` or `src/`, and
a stack trace never reaches the browser.

Covered by "says it is resting when the server is misconfigured, and leaks
nothing" in `tests/route.test.ts`.

## 4. Cost and abuse

Three limits, in this order, all before the Anthropic client is constructed, so
a refused request spends nothing:

- A body over 64 KB is refused on its declared length, before it is read.
- A prompt over 8,000 characters is refused. The browser shows the same limit,
  but the server does not trust it.
- A per-IP sliding window, 10 checks an hour by default, then the daily cap
  computed from the monthly budget and the measured cost of a check.

Both counters live in one Upstash store, shared by production and preview, and
both fail closed: a store that cannot be reached means "Preflight is resting"
rather than an uncapped run. The hourly check runs before the daily one, so one
flood cannot spend everybody's day.

The per-IP key comes from `ipAddress(request)`, which reads `x-real-ip`. Vercel
documents that header as identical to `x-forwarded-for`, which it overwrites and
does not forward from outside, to prevent IP spoofing. A custom forwarded-for
needs an Enterprise trusted proxy, which this project does not have, so the key
is the platform's view of the client rather than the client's claim about
itself. Behind any other host, that assumption would have to be rechecked.

No prompt text is counted. `AnalyzeMetrics` carries token counts, timings and a
failure kind, and nothing else.

Checked: `app/api/analyze/route.ts`, `src/lib/limits.ts`, `src/lib/budget.ts`.
Covered by `tests/limits.test.ts` and `tests/route.test.ts`.

Source: [Vercel request headers](https://vercel.com/docs/headers/request-headers).

## The Top 10, line by line

| Category | Applies | Why |
|---|---|---|
| Broken access control | No | Nothing to access. One public page and one public route, no accounts, no roles, no objects belonging to anybody. |
| Cryptographic failures | No | Nothing is stored, so nothing is stored badly. HTTPS is the platform's. The two secrets are environment variables on the server. |
| Injection | Partly | No SQL and no shell. The one injection surface is prompt injection, in section 1. Output encoding is React's, in section 2. |
| Insecure design | Partly | The design is the control: a model describes, code decides. A model cannot choose a product, model or effort level, which is enforced by the rulebook refusing to load if a tier 2 source tries. |
| Security misconfiguration | Addressed | Response headers were missing and are now set in `next.config.ts`. A full content-security-policy was considered and left out, with the reason recorded there. |
| Vulnerable components | Checked | `npm audit` reports 0 vulnerabilities, with and without dev dependencies. Eight runtime dependencies. |
| Authentication failures | No | There is no authentication, by design. |
| Integrity failures | Partly | No CDN scripts and no dynamic imports from outside. Rules are data in the repo and can only change through a pull request that CI checks. |
| Logging and monitoring failures | By design | Nothing is logged, which is the privacy promise. Counters stand in. A production log sample is still owed, below. |
| Server-side request forgery | No | The server makes exactly one outbound call, to the Anthropic SDK's own endpoint. No URL from a request or from a model is ever fetched. |

Not in the Top 10 but worth saying: there is no CSRF surface, because there is
no session and no cookie to ride on. A forged POST to `/api/analyze` is the same
as an honest one, and it spends somebody's rate limit, which the limits already
bound.

## What changed because of this review

`next.config.ts` now sets five response headers on every path:
`x-content-type-options: nosniff`, `referrer-policy: no-referrer`,
`content-security-policy: frame-ancestors 'none'`, `x-frame-options: DENY` and a
`permissions-policy` that asks for no camera, microphone or location. They are
covered by `tests/headers.test.ts`.

Nothing else needed fixing.

## Accepted, with reasons

- **No full content-security-policy.** Next.js inlines its own scripts, so a
  real policy needs a nonce on every response, which makes both pages dynamic.
  That is a render per visit to protect a page that embeds nothing, stores
  nothing and has no session to steal. The framing rule is the part worth
  having, and it is set.
- **The body is parsed before the length check when no content-length arrives.**
  The platform caps a request body well below anything that would matter, and
  the prompt limit is checked straight after parsing.
- **Preview deployments carry the API key.** They sit behind the Vercel login,
  so a check on a preview is somebody with access to the project, and it spends
  from the same daily cap, which is the intended behaviour.
- **Production and preview share one daily counter.** One key, one budget, one
  cap.

## Still owed

SPEC 6.3 asks for a production log sample as well as a codebase search, to show
that no prompt text is ever logged. The codebase half is enforced by a test. The
log half needs real traffic, so it stays open until the site has some.
