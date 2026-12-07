import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CheckForm } from "../app/check-form";
import { fixtures } from "../fixtures/index";
import { decide } from "@/lib/decide";
import { formatDate } from "@/lib/freshness";
import type { Example } from "../app/example";

/**
 * SPEC 7, M5: a rule past its freshness window shows the marker. What the
 * visitor sees is the proof, so this renders the real component rather than
 * asserting on the decision object.
 */
const [first] = fixtures;
if (first === undefined) throw new Error("no fixtures");
const classification = first.classification;

function exampleAt(now: Date): Example {
  return {
    prompt: "Fix the login redirect bug in my Next.js app",
    decision: decide(classification, now),
    rewrittenPrompt: "Fix it, and say how you checked.",
    fillIn: [],
    rewriteNotes: [],
    assumptions: [],
  };
}

// Today, where the rulebook test already proves nothing is stale, and a date
// far enough ahead that everything is.
const today = new Date();
const someYearsOn = new Date("2099-01-01T00:00:00Z");

describe("the verdict a visitor sees", () => {
  it("says nothing about freshness while the rules are current", () => {
    const html = renderToStaticMarkup(<CheckForm example={exampleAt(today)} />);
    expect(html).not.toContain("out of date");
  });

  it("marks the line whose rule has passed the 45-day window", () => {
    const example = exampleAt(someYearsOn);
    const productRule = example.decision.product?.ruleIds[0];
    expect(productRule).toBeDefined();
    if (productRule === undefined) return;

    const cited = example.decision.sources[productRule];
    expect(cited?.stale).toBe(true);

    const html = renderToStaticMarkup(<CheckForm example={example} />);
    expect(html).toContain(
      `Last checked ${formatDate(cited?.lastVerified ?? "")}, so it may be out of date.`,
    );
  });

  it("still shows the verdict and its source alongside the marker", () => {
    const html = renderToStaticMarkup(<CheckForm example={exampleAt(someYearsOn)} />);
    expect(html).toContain("reading-value");
    expect(html).toContain("reading-source");
  });

  it("marks a stale warning too, where being out of date matters most", () => {
    const withWarnings = fixtures
      .map((candidate) => candidate.classification)
      .find((candidate) => decide(candidate, someYearsOn).warnings.length > 0);
    expect(withWarnings).toBeDefined();
    if (withWarnings === undefined) return;

    const example: Example = {
      ...exampleAt(someYearsOn),
      decision: decide(withWarnings, someYearsOn),
    };
    const html = renderToStaticMarkup(<CheckForm example={example} />);
    expect(html).toContain('class="item-stale"');
  });
});
