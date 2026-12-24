# Preflight research cycle prompt

Paste everything below the line into Claude chat. Fill in the two blanks first.

---

Research task. Facts only. Use web search and read the pages. Do not answer from memory.

I maintain a public tool that recommends the right Claude product, model and effort level for a prompt. Its rules were last verified on **[LAST VERIFIED DATE]**, rules version **[VERSION]**.

Find what has changed since that date. Check these, in this order:

1. **Products.** New, renamed, merged or retired Claude products and surfaces. Changes to what chat, tasks (Cowork), Claude Code, Duet and Claude in Chrome can do, and which plans get them.
2. **Models.** New or retired models. Changes to which model is the default where.
3. **Effort.** Changes to effort level names, defaults, or Anthropic's advice on choosing one.
4. **Plans and limits.** Changes to plan names, usage limits, or how usage is shared across products.
5. **Extending Claude.** New guidance on skills, projects, scheduled tasks, hooks, subagents, connectors, plugins or mods.
6. **Prompting.** New official prompting or best-practice guidance.

Sources to check every time:

- https://support.claude.com (Help Center, release notes)
- https://code.claude.com/docs (best practices, costs, platforms, features overview, changelog)
- https://platform.claude.com/docs (models, effort, pricing, release notes)
- https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices and the per-model prompting pages it links
- https://claude.com/changelog
- https://academy.claude.com
- https://claude.com/blog and https://www.anthropic.com/news
- Posts and talks by Anthropic staff
- Then, separately, well-known community experts. Label these as opinion.

Report in exactly this shape:

**New guidance: YES or NO**

Then one table:

| What changed | Old | New | Source link | Date of change | Tier |

Tier 1 is Anthropic docs or Help Center. Tier 2 is Anthropic staff, blog or Academy. Tier 3 is community opinion.

Rules for the report:

- One row per change. Plain English. One sentence per cell.
- If you could not confirm something on an Anthropic page, say so in the row.
- If nothing changed in a category, write "No change found" for it under the table.
- End with a list of anything you could not check.
