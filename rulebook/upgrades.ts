import type { Rule } from "@/lib/types";
import { SOURCES } from "./sources";

/**
 * Whether the job should really be a scheduled task, a skill, a project, a
 * line in CLAUDE.md, a hook, a subagent, an MCP server or a mod.
 *
 * Upgrades are suggestions rather than the verdict, so tier 2 is allowed here
 * (ADR D3). At most three reach the page (SPEC section 1).
 */
export const upgradeRules: readonly Rule[] = [
  {
    id: "upgrade.scheduled_task",
    kind: "upgrade",
    when: { recurring: "scheduled" },
    priority: 70,
    label: "Make it a scheduled task",
    why: "A scheduled task runs while you are not watching.",
    firstStep: "Until you trust it, have it draft for your review rather than send on your behalf.",
    source: SOURCES.academyCoworkPermissions,
    lastVerified: "2026-12-06",
  },
  {
    id: "upgrade.skill",
    kind: "upgrade",
    when: { repeatedProcedure: true },
    priority: 65,
    label: "Make it a skill",
    why: "Once you have pasted the same playbook or multi-step procedure in for the third time, it belongs in a skill.",
    firstStep: "Write the steps once as a skill, then call it by name.",
    source: SOURCES.codeFeatures,
    lastVerified: "2026-12-06",
  },
  {
    id: "upgrade.project",
    kind: "upgrade",
    when: {
      needsLocalFiles: true,
      taskType: { oneOf: ["deliverable", "research", "data_analysis"] },
    },
    priority: 60,
    label: "Put it in a project",
    why: "A project is a workspace tied to one stream of work, and every conversation in it can reach the folders and links you add.",
    firstStep: "Create the project and add the files once, instead of attaching them each time.",
    source: SOURCES.academyCoworkContext,
    lastVerified: "2026-12-06",
  },
  {
    id: "upgrade.claude_md",
    kind: "upgrade",
    when: { touchesRepo: true, repeatedProcedure: true },
    priority: 55,
    label: "Put the standing rule in CLAUDE.md",
    why: "CLAUDE.md is where project conventions and 'always do X' rules live. Claude follows them as instructions, so they are a request rather than a guarantee.",
    firstStep: "Add the line, and keep the file short: anything you have had to correct twice already.",
    source: SOURCES.codeFeatures,
    lastVerified: "2026-12-06",
  },
  {
    id: "upgrade.hook",
    kind: "upgrade",
    when: { touchesRepo: true, repeatedProcedure: true, correctnessCritical: true },
    priority: 50,
    label: "Make it a hook",
    why: "A hook is for a rule with zero exceptions, so it happens whatever the model decides. A prompt alone cannot guarantee that.",
    source: SOURCES.codeBestPractices,
    lastVerified: "2026-12-06",
  },
  {
    id: "upgrade.subagent",
    kind: "upgrade",
    when: { taskType: "code_review" },
    priority: 45,
    label: "Send it to a subagent",
    why: "A subagent gets you a reviewer that has not seen how the code was written, and keeps long output out of your own session.",
    firstStep: "Ask for a short summary back rather than the full output.",
    source: SOURCES.codeBestPractices,
    lastVerified: "2026-12-06",
  },
  {
    id: "upgrade.mcp",
    kind: "upgrade",
    when: { needsOutsideService: true, needsWebsiteWithoutConnector: false },
    priority: 40,
    label: "Connect it with MCP",
    why: "MCP connects Claude to external services and tools, for outside data or actions.",
    source: SOURCES.codeFeatures,
    lastVerified: "2026-12-06",
  },
  {
    id: "upgrade.mod",
    kind: "upgrade",
    when: { wantsToolingChange: true },
    priority: 35,
    label: "That is a mod",
    why: "A mod is code that runs with your permissions. It can read and write your files, start processes and make network requests, so install mods only from authors and marketplaces you trust.",
    firstStep: "Read 'Decide whether to trust a mod' before installing one. Mods are not sandboxed.",
    source: SOURCES.modsOverview,
    lastVerified: "2026-12-06",
  },
];
