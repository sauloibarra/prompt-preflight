import { describe, expect, it } from "vitest";
import { fromOwnSite } from "@/lib/origin";

/**
 * Security review H1. The attack these pin down: another site puts a `no-cors`
 * POST on its own page and spends the budget through its visitors' browsers,
 * one per visitor, so the per-IP limit never fires.
 */
function request(headers: Record<string, string>): Request {
  return new Request("https://preflight.test/api/analyze", {
    method: "POST",
    headers: { host: "preflight.test", ...headers },
    body: JSON.stringify({ prompt: "hello" }),
  });
}

describe("fromOwnSite", () => {
  it("lets our own form through", () => {
    expect(
      fromOwnSite(request({ "sec-fetch-site": "same-origin", origin: "https://preflight.test" })),
    ).toBe(true);
  });

  it("lets a sibling subdomain through", () => {
    expect(fromOwnSite(request({ "sec-fetch-site": "same-site" }))).toBe(true);
  });

  it("turns away another site's page", () => {
    expect(
      fromOwnSite(request({ "sec-fetch-site": "cross-site", origin: "https://evil.test" })),
    ).toBe(false);
  });

  it("turns away a request no page triggered, which our form never is", () => {
    expect(fromOwnSite(request({ "sec-fetch-site": "none" }))).toBe(false);
  });

  it("turns away the no-cors POST even though it hides its content type", () => {
    // What `fetch(url, { method: "POST", mode: "no-cors", body })` actually
    // sends from evil.test: a safelisted content type, so no CORS preflight.
    expect(
      fromOwnSite(
        request({
          "content-type": "text/plain;charset=UTF-8",
          origin: "https://evil.test",
          "sec-fetch-site": "cross-site",
          "sec-fetch-mode": "no-cors",
        }),
      ),
    ).toBe(false);
  });

  it("falls back to the Origin when Sec-Fetch-Site is missing", () => {
    expect(fromOwnSite(request({ origin: "https://preflight.test" }))).toBe(true);
    expect(fromOwnSite(request({ origin: "https://evil.test" }))).toBe(false);
  });

  it("is not fooled by an Origin that only starts with our host", () => {
    expect(fromOwnSite(request({ origin: "https://preflight.test.evil.test" }))).toBe(false);
  });

  it("is not fooled by an Origin that is not a URL", () => {
    expect(fromOwnSite(request({ origin: "null" }))).toBe(false);
    expect(fromOwnSite(request({ origin: "preflight.test" }))).toBe(false);
  });

  it("lets a script with neither header through, because the counters hold it", () => {
    // Being honest about the scope: this check is for drive-by abuse from
    // other people's pages, not for a determined script.
    expect(fromOwnSite(request({}))).toBe(true);
  });

  it("refuses when the serving host is unknown and the Origin is not ours", () => {
    const headerless = new Request("https://preflight.test/api/analyze", {
      method: "POST",
      headers: { origin: "https://evil.test" },
    });
    expect(fromOwnSite(headerless)).toBe(false);
  });
});
