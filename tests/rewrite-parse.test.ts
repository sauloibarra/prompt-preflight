import { describe, expect, it } from "vitest";
import { findBlanks, findInventedSpecifics, splitRewrite } from "@/lib/rewrite-parse";

describe("splitRewrite", () => {
  it("splits the rewrite from the notes", () => {
    const { prompt, notes } = splitRewrite(
      "Fix the redirect in [file].\nRun the auth tests after.\n---\n- Named the check to run.\n- Left the file as a blank.",
    );
    expect(prompt).toBe("Fix the redirect in [file].\nRun the auth tests after.");
    expect(notes).toEqual(["Named the check to run.", "Left the file as a blank."]);
  });

  it("keeps the whole answer when no separator comes back", () => {
    const { prompt, notes } = splitRewrite("Just the rewrite, no notes.");
    expect(prompt).toBe("Just the rewrite, no notes.");
    expect(notes).toEqual([]);
  });

  it("takes at most four notes", () => {
    const { notes } = splitRewrite("x\n---\n- a\n- b\n- c\n- d\n- e\n- f");
    expect(notes).toEqual(["a", "b", "c", "d"]);
  });

  it("accepts the bullet characters a model actually uses", () => {
    const { notes } = splitRewrite("x\n---\n* a\n• b\n- c");
    expect(notes).toEqual(["a", "b", "c"]);
  });
});

describe("findBlanks", () => {
  it("lists each blank once, in order", () => {
    expect(findBlanks("Send [file path] to [recipient] by [deadline], then [file path] again")).toEqual(
      ["file path", "recipient", "deadline"],
    );
  });

  it("finds none when there are none", () => {
    expect(findBlanks("No blanks here.")).toEqual([]);
  });
});

describe("findInventedSpecifics", () => {
  it("flags a file name the original never gave", () => {
    expect(findInventedSpecifics("Fix the login bug", "Fix the login bug in src/auth.ts")).toContain(
      "src/auth.ts",
    );
  });

  it("flags a number the original never gave", () => {
    expect(findInventedSpecifics("Summarize the tickets", "Summarize the top 25 tickets")).toContain(
      "25",
    );
  });

  it("allows a number the original did give, however it was punctuated", () => {
    expect(findInventedSpecifics("Across 40 files", "Across 40 files, carefully")).toEqual([]);
    expect(findInventedSpecifics("We have 1,200 rows", "Handle all 1200 rows")).toEqual([]);
  });

  it("allows a blank, which is the whole point of leaving one", () => {
    expect(findInventedSpecifics("Fix the login bug", "Fix the login bug in [file path]")).toEqual([]);
  });

  it("flags an invented month", () => {
    expect(findInventedSpecifics("Do it soon", "Do it by March")).toContain("March");
  });

  it("does not read e.g. as a file name", () => {
    expect(findInventedSpecifics("Explain it", "Explain it, e.g. with an example")).toEqual([]);
  });
});
