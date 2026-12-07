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
