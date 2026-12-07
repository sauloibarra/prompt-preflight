import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Masthead } from "../app/masthead";
import { readHomeSite } from "@/lib/config";
import type { EnvLike } from "@/lib/env";

/**
 * The tool is reached from the site that links to it, and a visitor who lands
 * here has no way back except the browser's own. The header is on every page,
 * so the way back belongs there.
 *
 * Nothing is hardcoded: the address comes from the host, and a copy of this
 * public repository that sets nothing gets no link rather than one pointing at
 * the site this copy was built for.
 */
const site = {
  NEXT_PUBLIC_PREFLIGHT_HOME_NAME: "Example Co",
  NEXT_PUBLIC_PREFLIGHT_HOME_URL: "https://example.com",
} satisfies EnvLike;

describe("reading the site from the environment", () => {
  it("takes the name and address the host gives", () => {
    expect(readHomeSite(site)).toEqual({ name: "Example Co", url: "https://example.com" });
  });

  it("gives nothing when the host says nothing, so a fork ships no link", () => {
    expect(readHomeSite({})).toBeUndefined();
  });

  it("treats an empty or blank address as no link, not as an empty one", () => {
    // `??` would have let these through, and an empty href is a link that
    // looks clickable and goes nowhere.
    expect(readHomeSite({ NEXT_PUBLIC_PREFLIGHT_HOME_URL: "" })).toBeUndefined();
    expect(readHomeSite({ NEXT_PUBLIC_PREFLIGHT_HOME_URL: "   " })).toBeUndefined();
  });

  it("refuses an address that is not http, whatever it is", () => {
    expect(readHomeSite({ NEXT_PUBLIC_PREFLIGHT_HOME_URL: "javascript:alert(1)" })).toBeUndefined();
    expect(readHomeSite({ NEXT_PUBLIC_PREFLIGHT_HOME_URL: "example.com" })).toBeUndefined();
  });

  it("falls back to the host name when the address has no name beside it", () => {
    expect(readHomeSite({ NEXT_PUBLIC_PREFLIGHT_HOME_URL: "https://www.example.com/x" })).toEqual({
      name: "example.com",
      url: "https://www.example.com/x",
    });
  });

  it("trims what the host gives, since a trailing space is invisible", () => {
    expect(
      readHomeSite({
        NEXT_PUBLIC_PREFLIGHT_HOME_NAME: "  Example Co  ",
        NEXT_PUBLIC_PREFLIGHT_HOME_URL: "  https://example.com  ",
      }),
    ).toEqual({ name: "Example Co", url: "https://example.com" });
  });
});

describe("the header a visitor sees", () => {
  const configured = renderToStaticMarkup(<Masthead homeSite={readHomeSite(site)} />);
  const bare = renderToStaticMarkup(<Masthead homeSite={undefined} />);

  it("shows the way out as an anchor to the site, named", () => {
    expect(configured).toContain('href="https://example.com"');
    expect(configured).toContain("Example Co");
  });

  it("shows no way out at all when no site is configured", () => {
    expect(bare).not.toContain("home-link");
    expect(bare).not.toContain("<nav");
  });

  it("keeps the rest of the header either way", () => {
    for (const html of [configured, bare]) {
      expect(html).toContain('href="/"');
      expect(html).toContain("theme-toggle");
    }
  });
});
