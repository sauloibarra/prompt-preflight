# Preflight's own rewrite policy

Most of what Preflight recommends comes from Anthropic's documentation. A few
rules about the rewrite itself are Preflight's own policy, because no public
source states them. They are listed here so that every rule in `/rulebook` has
a source a reader can check, and so that the page can tag them honestly as this
tool's rules rather than Anthropic's guidance.

Rules sourced to this file carry `author: "Preflight"`.

## 1. Keep the user's intent and voice

The rewrite says what the user meant, in a register they would recognise. It
never adds a requirement they did not ask for, never widens the scope, and never
quietly changes the deliverable.

*Why:* a rewrite that asks for different work is not a better prompt. It is a
different prompt, and the user cannot tell which parts they agreed to.

## 2. Never invent a fact

The rewrite never introduces a file name, path, number, date, name, price or
quantity that was not in the original prompt. Where the prompt is missing a
detail that the work needs, the rewrite leaves a `[bracket]` blank for the user
to fill, and the blank is listed under "Fill in before you send".

*Why:* an invented specific is worse than a missing one. The user sends it
without noticing, and Claude works from a false premise.

## 3. Say what the output should look like

The rewrite states the shape of the result: a file, a table, a diff, a short
answer, a count. Where the original prompt already says, the rewrite keeps it.

*Why:* the output format is the most common thing a prompt leaves out, and the
cheapest to add.

## 4. Steps in order, and where to stop

For work that acts on something outside the conversation, the rewrite lists the
steps in the order they happen, names the target, and says what Claude should
stop and ask about before acting.

*Why:* an agent that acts on the world needs to know which step is the one it
should not take on its own.
