import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Masthead } from "../app/masthead";
import { homeSiteName, homeSiteUrl } from "@/lib/config";

/**
 * The tool is reached from the site that links to it, and a visitor who lands
 * here has no way back except the browser's own. The header is on every page,
 * so the way back belongs there. This renders the real component, because a
 * link nobody can see is no way back at all.
 */
const html = renderToStaticMarkup(<Masthead />);

/** A fork sets its own site, and must not fail this suite for doing so. */
const overridden = process.env["NEXT_PUBLIC_PREFLIGHT_HOME_URL"] !== undefined;

describe("the way back to the site that links here", () => {
  it("is an anchor to the site in the header", () => {
    expect(html).toContain(`href="${homeSiteUrl}"`);
    expect(homeSiteUrl).toMatch(/^https:\/\//);
  });

  it.skipIf(overridden)("points at the site this one is linked from by default", () => {
    expect(homeSiteUrl).toBe("https://arisetechco.com");
  });

  it("names the site, so the link says where it goes", () => {
    expect(html).toContain(homeSiteName);
  });

  it("leaves the wordmark pointing at the check itself", () => {
    expect(html).toContain('href="/"');
  });
});
