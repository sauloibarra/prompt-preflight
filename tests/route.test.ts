import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/analyze/route";
import type { LimitVerdict } from "@/lib/limits";
import { messages } from "@/lib/messages";

/**
 * The real limiter talks to Upstash, so these tests set the verdict directly.
 * The order of the two counters, the cap of 0 and the fail-closed choice are
 * covered against the real function in tests/limits.test.ts.
 */
const limiter = vi.hoisted(() => ({ verdict: "allowed" as LimitVerdict }));

vi.mock("@/lib/limits", () => ({
  createCounters: () => ({ allowIp: async () => true, allowToday: async () => true }),
  verdictFor: async () => limiter.verdict,
}));

const originalEnv = { ...process.env };

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("https://example.test/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function firstEvent(response: Response): Promise<unknown> {
  const text = await response.text();
  const [line] = text.trim().split("\n");
  return JSON.parse(line ?? "{}");
}

beforeEach(() => {
  process.env["PREFLIGHT_CLASSIFY_MODEL"] = "claude-haiku-5-5";
  process.env["PREFLIGHT_CLASSIFY_EFFORT"] = "low";
  process.env["PREFLIGHT_REWRITE_MODEL"] = "claude-haiku-5-5";
  process.env["PREFLIGHT_REWRITE_EFFORT"] = "";
  process.env["ANTHROPIC_API_KEY"] = "not-a-real-key-never-used-in-these-tests";
  process.env["MONTHLY_BUDGET_USD"] = "150";
  process.env["MEASURED_COST_PER_CHECK_USD"] = "0.00078";
  process.env["RATE_LIMIT_CHECKS_PER_HOUR"] = "10";
  process.env["KV_REST_API_URL"] = "https://store.test";
  process.env["KV_REST_API_TOKEN"] = "not-a-real-token";
  limiter.verdict = "allowed";
});

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("POST /api/analyze", () => {
  it("turns a body that is not JSON away", async () => {
    const response = await POST(post("this is not json"));
    expect(response.status).toBe(400);
    expect(await firstEvent(response)).toEqual({ type: "error", text: messages.notAPrompt });
  });

  it("turns away a prompt over the length limit", async () => {
    const response = await POST(post({ prompt: "x".repeat(8_001) }));
    expect(response.status).toBe(413);
    expect(await firstEvent(response)).toEqual({ type: "error", text: messages.tooLong });
  });

  it("turns away an oversized body before reading it", async () => {
    const response = await POST(post({ prompt: "x" }, { "content-length": String(200 * 1024) }));
    expect(response.status).toBe(413);
  });

  it("says it is resting when the server is misconfigured, and leaks nothing", async () => {
    delete process.env["PREFLIGHT_CLASSIFY_MODEL"];
    const response = await POST(post({ prompt: "Fix the login bug" }));
    expect(response.status).toBe(503);
    const body = await firstEvent(response);
    expect(body).toEqual({ type: "error", text: messages.resting });
    expect(JSON.stringify(body)).not.toMatch(/PREFLIGHT_|ANTHROPIC_|key/i);
  });

  it("streams newline-delimited JSON and asks nobody to cache it", async () => {
    delete process.env["PREFLIGHT_CLASSIFY_MODEL"];
    const response = await POST(post({ prompt: "anything" }));
    expect(response.headers.get("content-type")).toMatch(/application\/x-ndjson/);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});

describe("the guardrails, from the browser's side (SPEC 6.3)", () => {
  it("shows the hourly message to an IP that has spent its allowance", async () => {
    limiter.verdict = "hourly";
    const response = await POST(post({ prompt: "Fix the login bug" }));
    expect(response.status).toBe(429);
    expect(await firstEvent(response)).toEqual({ type: "error", text: messages.hourlyLimit });
  });

  it("shows the daily message once the cap is spent", async () => {
    limiter.verdict = "daily";
    const response = await POST(post({ prompt: "Fix the login bug" }));
    expect(response.status).toBe(429);
    expect(await firstEvent(response)).toEqual({
      type: "error",
      text: "Daily limit reached. Try again tomorrow.",
    });
  });

  it("rests rather than spending when the counter store is unreachable", async () => {
    limiter.verdict = "unavailable";
    const response = await POST(post({ prompt: "Fix the login bug" }));
    expect(response.status).toBe(503);
    expect(await firstEvent(response)).toEqual({ type: "error", text: messages.resting });
  });

  it("rests rather than running uncapped when the store is not configured", async () => {
    delete process.env["KV_REST_API_URL"];
    const response = await POST(post({ prompt: "Fix the login bug" }));
    expect(response.status).toBe(503);
    const body = await firstEvent(response);
    expect(body).toEqual({ type: "error", text: messages.resting });
    expect(JSON.stringify(body)).not.toMatch(/KV_|TOKEN|store/i);
  });

  it("checks the limit before the API key, so a refused request spends nothing", async () => {
    limiter.verdict = "hourly";
    delete process.env["PREFLIGHT_CLASSIFY_MODEL"];
    const response = await POST(post({ prompt: "Fix the login bug" }));
    expect(response.status).toBe(429);
    expect(await firstEvent(response)).toEqual({ type: "error", text: messages.hourlyLimit });
  });

  /**
   * Security review H1. Another site's page must not be able to spend the
   * budget through its visitors' browsers.
   */
  it("turns away another site's page before anything is read or spent", async () => {
    // Nothing else is configured, so if the check ever stopped running this
    // would reach a different refusal and the status would change.
    delete process.env["PREFLIGHT_CLASSIFY_MODEL"];
    delete process.env["KV_REST_API_URL"];

    const response = await POST(
      post({ prompt: "Fix the login bug" }, { origin: "https://evil.test" }),
    );

    expect(response.status).toBe(403);
    expect(await firstEvent(response)).toEqual({ type: "error", text: messages.offSite });
  });

  it("still answers its own page", async () => {
    const response = await POST(
      post(
        { prompt: "Fix the login bug" },
        { host: "preflight.test", origin: "https://preflight.test" },
      ),
    );
    expect(response.status).toBe(200);
  });
});
