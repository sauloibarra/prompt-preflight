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

describe("the way back to the site that links here", () => {
  it("is an anchor to the site in the header", () => {
    expect(html).toContain(`href="${homeSiteUrl}"`);
    expect(homeSiteUrl).toBe("https://arisetechco.com");
  });

  it("names the site, so the link says where it goes", () => {
    expect(html).toContain(homeSiteName);
  });

  it("leaves the wordmark pointing at the check itself", () => {
    expect(html).toContain('href="/"');
  });
});
