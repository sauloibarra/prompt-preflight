import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

/**
 * The M6 security review asked for a few response headers on a page that has
 * no accounts and no cookies. They are configuration, so a test is the only
 * thing that notices when they go missing.
 */
describe("response headers", () => {
  it("sets them on every path", async () => {
    expect(nextConfig.headers).toBeDefined();
    const rules = await nextConfig.headers?.();
    expect(rules).toHaveLength(1);

    const [rule] = rules ?? [];
    expect(rule?.source).toBe("/:path*");

    const keys = (rule?.headers ?? []).map((header) => header.key);
    expect(keys).toContain("x-content-type-options");
    expect(keys).toContain("referrer-policy");
    expect(keys).toContain("content-security-policy");
    expect(keys).toContain("x-frame-options");
    expect(keys).toContain("permissions-policy");
  });

  it("refuses to be framed, and sniffed", async () => {
    const [rule] = (await nextConfig.headers?.()) ?? [];
    const value = (key: string) =>
      (rule?.headers ?? []).find((header) => header.key === key)?.value;

    expect(value("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(value("x-frame-options")).toBe("DENY");
    expect(value("x-content-type-options")).toBe("nosniff");
    expect(value("referrer-policy")).toBe("no-referrer");
  });
});
