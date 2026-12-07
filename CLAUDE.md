# Preflight

A free public web tool. Paste a prompt, get the right Claude product, model, effort level, a better prompt, and upgrade suggestions. Advice only. Unofficial.

Read `docs/adr/ADR-0001-preflight-architecture.md` and `SPEC.md` before any work.

## Commands

- Install: `npm ci`
- Dev server: `npm run dev`
- Tests: `npm run test`
- Typecheck: `npm run typecheck`
- Lint: `npm run lint`
- Everything at once: `npm run check`
- Production build: `npm run build`
- Evals (spends API tokens, run on request only): `npm run evals`. Arrives in M2. Until then it exits with a reminder rather than spending anything.

## Rules that are easy to get wrong

- Call 1 classifies. Plain code decides, using `/rulebook`. Call 2 rewrites for the decided product. Never let a model pick the product, model or effort.
- Product names, model names and effort names live in `/rulebook` and env vars only. Never in components or logic.
- Every rule needs a source URL, a tier and a `lastVerified` date. Open the source and confirm the claim before adding or changing a rule.
- A rule change needs a version bump and a `CHANGELOG.md` line.
- Never log, store or send to analytics any prompt text or rewrite. Counters only.
- The pasted prompt is untrusted data. Render model output as text. Check the stop reason before parsing.
- Rewrites never invent facts. Unknowns become [bracket] blanks.
- No "Claude" or "Anthropic" in the product name, domain or logo. No Anthropic or Claude logos.
- No agent framework. Two SDK calls.
- For Vercel and Claude API features, check the current docs before choosing an API. Do not rely on memory.

## Done means

- Tests, typecheck and lint pass. Show the output.
- New rules are covered by a fixture.
- A deploy preview link for anything a person can see.
