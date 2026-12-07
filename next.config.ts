import type { NextConfig } from "next";

/**
 * Headers for a page that has no accounts, no cookies and nothing stored
 * (M6 security review). Each one is here because it is cheap and rules
 * something out, not because the page does anything that needs it.
 *
 * There is no full content-security-policy. Next.js inlines its own scripts,
 * so a real policy needs a nonce on every response, which would make both
 * pages dynamic and cost a render per visit to protect a page that embeds
 * nothing and stores nothing. The framing rule is the part worth having.
 */
const securityHeaders = [
  // The rewrite comes from a model and is served as text. This stops a browser
  // deciding for itself that a response is something else.
  { key: "x-content-type-options", value: "nosniff" },
  // Nothing about a visit should travel to the pages the verdict links out to.
  { key: "referrer-policy", value: "no-referrer" },
  // Nobody frames Preflight and passes its advice off as their own.
  { key: "content-security-policy", value: "frame-ancestors 'none'" },
  { key: "x-frame-options", value: "DENY" },
  // Preflight asks for no device permissions, so it asks for none.
  { key: "permissions-policy", value: "camera=(), microphone=(), geolocation=()" },
] as const;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  headers() {
    return Promise.resolve([{ source: "/:path*", headers: [...securityHeaders] }]);
  },
};

export default nextConfig;
