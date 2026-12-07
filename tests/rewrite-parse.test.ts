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

  it("does not read list numbering as an invented number", () => {
    const rewrite = [
      "Do this in order:",
      "1. Open the file.",
      "2. Change the thing.",
      "3) Run the tests.",
      "- 4. A nested one.",
    ].join("\n");
    expect(findInventedSpecifics("Do the thing in order", rewrite)).toEqual([]);
  });

  it("still catches a real number in the middle of a line", () => {
    expect(findInventedSpecifics("Summarize the tickets", "Summarize the top 25 tickets")).toContain(
      "25",
    );
  });

  it("does not read a reference to its own steps as an invented number", () => {
    const rewrite = [
      "Do this:",
      "1. Measure first.",
      "2. Propose fixes.",
      "",
      "Reply with the step 1 findings and the step 2 proposal.",
    ].join("\n");
    expect(findInventedSpecifics("Make the dashboard faster", rewrite)).toEqual([]);
  });

  it("does not read a run of its own steps as invented numbers", () => {
    const rewrite = [
      "Do this:",
      "1. Find the files.",
      "2. Change them.",
      "3. Run the tests.",
      "4. Run the linter.",
      "",
      "Reply with the command outputs from steps 3 and 4.",
    ].join("\n");
    expect(findInventedSpecifics("Refactor the auth code", rewrite)).toEqual([]);
  });

  it("does not read the rewrite numbering its own output as invented", () => {
    const rewrite = "Give me a heading for each step, numbered 1 to 12 to match my list.";
    expect(findInventedSpecifics("Here is our 12-step process, run it", rewrite)).toEqual([]);
  });

  it("still catches a real number next to a step reference", () => {
    const rewrite = "After step 2, summarize the top 25 tickets.";
    expect(findInventedSpecifics("Summarize the tickets", rewrite)).toContain("25");
  });

  it("does not read the ordinary word may as an invented month", () => {
    const rewrite = "Confirm the range first, because I may want a different window.";
    expect(findInventedSpecifics("Summarize last week", rewrite)).toEqual([]);
  });

  it("still catches a real month", () => {
    expect(findInventedSpecifics("Do it soon", "Deliver it by May 14")).toContain("May");
  });

  it("does not read e.g. as a file name", () => {
    expect(findInventedSpecifics("Explain it", "Explain it, e.g. with an example")).toEqual([]);
  });
});
