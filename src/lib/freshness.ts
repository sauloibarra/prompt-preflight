import { STALE_AFTER_DAYS } from "@rulebook/version";
import type { Rule } from "./types";

const msPerDay = 24 * 60 * 60 * 1000;

/** Whole days between an ISO date and a moment, negative if the date is ahead. */
export function daysSince(isoDate: string, now: Date): number {
  const then = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(then)) throw new Error(`not an ISO date: ${isoDate}`);
  return Math.floor((now.getTime() - then) / msPerDay);
}

/**
 * A rule nobody has confirmed for 45 days shows a "may be out of date" marker
 * (ADR D4). The rulebook does not stop working; it says so.
 */
export function isStale(rule: Rule, now: Date = new Date()): boolean {
  return daysSince(rule.lastVerified, now) > STALE_AFTER_DAYS;
}

/** The rules that have passed the window, for the changelog page to name. */
export function staleRules(rules: readonly Rule[], now: Date = new Date()): readonly Rule[] {
  return rules.filter((rule) => isStale(rule, now));
}

const monthNames = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * An ISO date as a person reads it: 2026-12-06 becomes 6 December 2026.
 *
 * Written out by hand rather than through `toLocaleDateString`, because this
 * date is rendered on the server and again in the browser. Two different ICU
 * builds would disagree and React would report a hydration mismatch.
 */
export function formatDate(isoDate: string): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (parts === null) return isoDate;
  const [, year, month, day] = parts;
  const name = monthNames[Number(month) - 1];
  if (year === undefined || day === undefined || name === undefined) return isoDate;
  return `${Number(day)} ${name} ${year}`;
}
