/**
 * Where a request came from (security review 2026-12-07, H1).
 *
 * The route spends money on behalf of whoever calls it. Without this check any
 * other website can put a `no-cors` POST on its own page and spend the budget
 * through its visitors' browsers, which also sidesteps the per-IP limit,
 * because each visitor brings their own address.
 *
 * Both headers below are set by the browser and cannot be changed by page
 * JavaScript, so this closes the drive-by case completely. It does not stop a
 * script that simply omits them; the counters and a bot check are what answer
 * that, and pretending otherwise would be the wrong kind of comfort.
 */

/** What a browser sends on a request it made from one of our own pages. */
const ownSite = ["same-origin", "same-site"];

/**
 * The host a request was addressed to. Vercel sets `host` to the deployment
 * that served it, so production, a preview URL, a custom domain and localhost
 * all compare correctly with nothing to configure.
 */
function servingHost(request: Request): string | null {
  return request.headers.get("host");
}

/** The `host` part of an `Origin`, or null when it is not a URL we can read. */
function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

export function fromOwnSite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site !== null) {
    // `cross-site` is another site's page. `none` is a request no page
    // triggered, which our own form never produces.
    return ownSite.includes(site);
  }

  // No `Sec-Fetch-Site`, so not a browser we can read. A browser always sends
  // `Origin` on a POST, so an `Origin` that is not ours is somebody else's
  // page and is refused. No `Origin` at all is a script rather than a browser,
  // and the counters are what hold that back.
  const origin = request.headers.get("origin");
  if (origin === null) return true;

  const host = servingHost(request);
  return host !== null && originHost(origin) === host;
}
