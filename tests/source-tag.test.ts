import { describe, expect, it } from "vitest";
import { isLinkable, sourceTag } from "@/lib/source-tag";
import { allRules } from "@rulebook/index";
import { SOURCES } from "@rulebook/sources";

describe("sourceTag", () => {
  it("calls Anthropic documentation Docs", () => {
    expect(sourceTag(SOURCES.codePlatforms)).toBe("Docs");
    expect(sourceTag(SOURCES.pricing)).toBe("Docs");
  });

  it("separates the Help Center from the docs, because they read differently", () => {
    expect(sourceTag(SOURCES.duetGetStarted)).toBe("Help Center");
  });

  it("names the Academy and the blog rather than calling them documentation", () => {
    expect(sourceTag(SOURCES.academyDuetTutorial)).toBe("Academy");
    expect(sourceTag(SOURCES.modelAndEffortBlog)).toBe("Anthropic blog");
  });

  it("owns up to a rule of our own instead of borrowing authority", () => {
    expect(sourceTag(SOURCES.preflightPolicy)).toBe("Our own rule");
  });

  it("gives every rule in the rulebook a tag", () => {
    for (const rule of allRules) {
      expect(sourceTag(rule.source).length, rule.id).toBeGreaterThan(0);
    }
  });
});

describe("isLinkable", () => {
  it("is true for a page somebody can open", () => {
    expect(isLinkable(SOURCES.codeBestPractices)).toBe(true);
  });

  it("is false for a rule of ours that lives in the repo", () => {
    expect(isLinkable(SOURCES.preflightPolicy)).toBe(false);
  });
});
