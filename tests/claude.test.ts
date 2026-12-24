import { afterEach, describe, expect, it, vi } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { createAnalyst } from "@/lib/claude";
import { classifyAttempts } from "@/lib/config";
import { classify } from "../fixtures/types";

/**
 * Call 1 against canned API responses, through the real SDK. A response can end
 * early with text that is not JSON, and the stop reason has to be read before
 * anything tries to parse it.
 */
type Canned = { stop_reason: string; text?: string };

function analystFor(responses: Canned[]) {
  const queue = [...responses];
  const fetch = vi.fn(async () => {
    const next = queue.shift();
    if (next === undefined) throw new Error("no canned response left");
    return new Response(
      JSON.stringify({
        id: "msg_test",
        type: "message",
        role: "assistant",
        model: "test-model",
        content: next.text === undefined ? [] : [{ type: "text", text: next.text }],
        stop_reason: next.stop_reason,
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 5 },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  });
  const client = new Anthropic({ apiKey: "test", baseURL: "https://api.test", maxRetries: 0, fetch });
  const analyst = createAnalyst(client, {
    classifyModel: "test-model",
    classifyEffort: "low",
    rewriteModel: "test-model",
    rewriteEffort: undefined,
  });
  return { analyst, fetch };
}

const good = JSON.stringify(classify({ taskType: "writing" }));

describe("classify, by stop reason", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns the classification when the response is whole", async () => {
    const { analyst } = analystFor([{ stop_reason: "end_turn", text: good }]);
    const outcome = await analyst.classify("hello");
    expect(outcome.status).toBe("ok");
  });

  it("reports a refusal even when its text is not JSON", async () => {
    const { analyst, fetch } = analystFor([{ stop_reason: "refusal", text: "I can't help" }]);
    expect((await analyst.classify("hello")).status).toBe("refusal");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each(["max_tokens", "schema_enforcement_failed"])(
    "retries after %s leaves the JSON cut short",
    async (stop_reason) => {
      const { analyst, fetch } = analystFor([
        { stop_reason, text: good.slice(0, 20) },
        { stop_reason: "end_turn", text: good },
      ]);
      expect((await analyst.classify("hello")).status).toBe("ok");
      expect(fetch).toHaveBeenCalledTimes(2);
    },
  );

  it("gives up as unusable, and never throws, when every attempt fails", async () => {
    const { analyst, fetch } = analystFor([
      { stop_reason: "schema_enforcement_failed" },
      { stop_reason: "end_turn", text: '{"inputKind":"prompt"}' },
    ]);
    expect((await analyst.classify("hello")).status).toBe("unusable");
    expect(fetch).toHaveBeenCalledTimes(classifyAttempts);
  });
});
