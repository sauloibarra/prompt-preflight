import type { Rule } from "@/lib/types";
import { EFFORT, PRODUCT } from "./names";
import { SOURCES } from "./sources";

/**
 * What to watch out for. At most two reach the page (SPEC section 1).
 */
export const warningRules: readonly Rule[] = [
  {
    id: "warning.duet_checks_at_intervals",
    kind: "warning",
    when: { product: PRODUCT.claudeDuet },
    priority: 70,
    label: "Duet checks in, it does not watch live",
    why: "It looks at your accounts at set intervals, so it might not see something urgent right away.",
    source: SOURCES.duetGetStarted,
    lastVerified: "2026-12-24",
  },
  {
    id: "warning.duet_background_usage",
    kind: "warning",
    when: { product: PRODUCT.claudeDuet },
    priority: 65,
    label: "Background work counts towards your weekly limit",
    why: "The morning brief and check-ins count towards your weekly limit but not your five-hour limit, so you may reach the weekly one sooner than with chat alone.",
    source: SOURCES.duetGetStarted,
    lastVerified: "2026-12-24",
  },
  {
    id: "warning.chrome_risk",
    kind: "warning",
    when: { product: PRODUCT.claudeInChrome },
    priority: 60,
    label: "Letting Claude act on websites carries risk",
    why: "Claude in Chrome is enhanced with safety classifiers but is still risky, and Anthropic asks you to read 'Use Claude in Chrome safely' before you start.",
    source: SOURCES.chromeGetStarted,
    lastVerified: "2026-12-24",
  },
  {
    id: "warning.projects_beta",
    kind: "warning",
    when: { product: PRODUCT.claudeCodeProjects },
    priority: 55,
    label: "Projects are in public beta",
    why: "They are in public beta on Pro, Max, Ultra, Team and Enterprise, and still rolling out gradually on Pro, Max and Ultra.",
    source: SOURCES.codeProjects,
    lastVerified: "2026-12-24",
  },
  {
    id: "warning.max_effort_is_slower",
    kind: "warning",
    when: { effort: EFFORT.max },
    priority: 50,
    label: "Max takes longer",
    why: "Expect longer response times at Max effort.",
    source: SOURCES.effortSettings,
    lastVerified: "2026-12-24",
  },
  {
    id: "warning.fable_weekly_limit",
    kind: "warning",
    when: { priorAttemptFailed: true, longRunning: true },
    priority: 45,
    label: "Fable has its own weekly limit",
    why: "Ultra plans have a weekly usage limit that applies across all models, and a separate weekly limit for Fable.",
    source: SOURCES.ultraPlan,
    lastVerified: "2026-12-24",
  },
  {
    id: "warning.local_files_need_desktop",
    kind: "warning",
    when: { needsLocalFiles: true },
    priority: 40,
    label: "Local files need the desktop app open",
    why: "Claude reaches your local files, the built-in browser and computer use only while Claude Desktop is open.",
    source: SOURCES.coworkAndChat,
    lastVerified: "2026-12-24",
  },
];
