# Changelog

Every rulebook change gets a version bump and a line here (ADR D4). The footer
shows the version and the date the rules were last verified.

## Rules 0.2.0 — 2026-12-24

First research cycle. Every cited page was reopened. 67 rules: 11 product, 8
model, 8 effort, 8 upgrade, 7 warning and 25 rewrite. The rules not named below
were confirmed as they stood.

- **Coding work now starts on Opus.** The costs page used to say Sonnet handles
  most coding tasks well. It now says to start with Opus for most coding and
  switch to Sonnet for lighter, well-scoped tasks. Medium difficulty moves from
  Sonnet to Opus; low difficulty stays on Sonnet.
- **Duet is out of its research preview.** It comes with Pro, Max, Ultra and Team
  plans in supported countries. The waitlist remains only for plans billed in
  the UK, Switzerland and the EEA. The preview warning is gone.
- **Duet has a model and effort setting.** It applies to chat and tasks you
  start. Briefs, check-ins and scheduled tasks use Duet's defaults, so the two
  lines now say "Duet's default" rather than that there is nothing to choose.
- New warning: Duet checks your accounts at set intervals, so it can miss
  something urgent. The usage warning now says background work counts towards
  the weekly limit and not the five-hour one.
- Four new rewrite rules: keep the reason beside its instruction, steer format by
  saying what to do, say how far a code change should go, and name the inputs
  for a multi-step task.
- "Say what the output should look like" cites Anthropic's prompting best
  practices, which now gives that advice. It was Preflight's own policy.
- "Drop the pressure words" carries the page's newer reason: emphasis mostly
  makes Claude over-apply a rule.
- The general Sonnet line said "a fraction of Opus". It says half, which is what
  the prices are.
- Four Academy titles follow the pages' new names.

## Rules 0.1.0 — 2026-12-06

First rulebook. 63 rules: 11 product, 8 model, 8 effort, 8 upgrade, 7 warning
and 21 rewrite. Every rule carries a source URL, a tier and a `lastVerified`
date, and every rule is reached by at least one fixture.

Each claim was checked against its source before it was written down, which
changed a dozen of the seed lines in `SPEC.md`:

- The Claude Code platforms page does not use the words "local session" or
  "cloud session", and does not say a cloud session needs a GitHub repository.
  The rule names the surfaces the page names and drops the GitHub claim.
- The Claude Code feature is called "Projects". Claude's own app has a
  different thing by the same name, so the two are named apart in the rulebook.
- Chat and Cowork are now one Claude, and the article gives no name for "a
  task". The two entries are now two ways of using one product.
- Claude in Chrome has no "only use trusted sites" line. The warning is the one
  the article does give: it is enhanced with safety classifiers but still risky.
- Duet does not merely run a fixed model. The article says you cannot choose a
  model, that it runs Opus 5.5, and that it works out the effort itself, so the
  effort line is sourced rather than guessed. Background work counts towards
  usage, which is now a warning with a source.
- The Claude Code costs page does not say Haiku is for simple or high-volume
  work; it says Haiku for simple subagent tasks. Haiku is a tier 2 note rather
  than a pick, and Sonnet and Opus are sourced to the pages that name them.
- Fable has no honest trigger from a prompt alone, so it is a note rather than a
  pick, shown when the user says an earlier attempt failed.
- The effort article does not say "one level above Default". The rule says what
  it says: raise the effort level.
- The usage-limits page contradicts "one task per prompt". It says to batch
  related requests into one message.
- The best-practices page does not advise asking for a plan before multi-file
  work, and does not give "state the output format" as prompt advice. The first
  is dropped; the second is now Preflight's own policy, written down in
  `docs/REWRITE-POLICY.md`.
- The documented prompt-improver URL now serves the general prompting guide, and
  no page found documents a Console prompt improver, so no rule names one.
