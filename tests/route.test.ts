import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "../app/api/analyze/route";
import { messages } from "@/lib/messages";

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
