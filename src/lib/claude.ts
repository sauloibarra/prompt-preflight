import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { classifyAttempts, classifyMaxTokens, rewriteMaxTokens } from "./config";
import type { ApiEffort, ModelConfig } from "./env";
import { classifySystemPrompt, dataBlock, rewriteSystemPrompt } from "./prompts";
import { classificationSchema, type Classification, type Rule } from "./types";

export type Usage = {
  inputTokens: number;
  outputTokens: number;
  /** Billed as output. Measured separately so the cost table can be honest. */
  thinkingTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

export const noUsage: Usage = {
  inputTokens: 0,
  outputTokens: 0,
  thinkingTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
};

export type ClassifyOutcome =
  | { status: "ok"; classification: Classification; usage: Usage }
  | { status: "refusal"; usage: Usage }
  | { status: "unusable"; reason: string; usage: Usage };

export type RewriteChunk =
  | { type: "delta"; text: string }
  | { type: "refusal" }
  | { type: "end"; usage: Usage; truncated: boolean };

export type RewriteInput = {
  prompt: string;
  product: string;
  rules: readonly Rule[];
};

export interface Analyst {
  classify(prompt: string): Promise<ClassifyOutcome>;
  /**
   * Streams the rewrite. A refusal can arrive after deltas have been sent, so
   * a caller must be able to drop what it has and show the refusal message.
   */
  rewrite(input: RewriteInput): AsyncIterable<RewriteChunk>;
}

function toUsage(usage: Anthropic.Usage): Usage {
  return {
    inputTokens: usage.input_tokens,
    outputTokens: usage.output_tokens,
    thinkingTokens: usage.output_tokens_details?.thinking_tokens ?? 0,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
  };
}

/**
 * Models after the 5.5 generation can stop with this reason, on a 200, when the
 * reply did not match the schema. The docs say to discard it and send again.
 * Compared as text because the installed SDK's type does not list it yet.
 * https://platform.claude.com/docs/en/build-with-claude/structured-outputs/troubleshooting
 */
function schemaNotEnforced(stopReason: string | null): boolean {
  return stopReason === "schema_enforcement_failed";
}

/** The JSON in the first text block, or null when there is none to read. */
function jsonIn(content: readonly Anthropic.ContentBlock[]): unknown {
  const block = content.find((item) => item.type === "text");
  if (block === undefined) return null;
  try {
    return JSON.parse(block.text);
  } catch {
    return null;
  }
}

/** A tag the pasted text cannot close, so it cannot pose as an instruction. */
function freshTag(): string {
  return `prompt-${crypto.randomUUID().slice(0, 8)}`;
}

function outputConfig(effort: ApiEffort | undefined): { effort?: ApiEffort } {
  return effort === undefined ? {} : { effort };
}

export function createAnalyst(client: Anthropic, config: ModelConfig): Analyst {
  return {
    async classify(prompt: string): Promise<ClassifyOutcome> {
      let lastFailure: ClassifyOutcome | null = null;

      // One retry on unusable output, then give up (ADR D9). The count lives
      // in config.ts because the daily cap has to charge for every attempt.
      for (let attempt = 0; attempt < classifyAttempts; attempt += 1) {
        // `create`, not `parse`: the SDK's `parse` reads the text as JSON before
        // it returns, so a refusal or a reply that was cut short would throw
        // here and the stop reason would never be looked at.
        const response = await client.messages.create({
          model: config.classifyModel,
          max_tokens: classifyMaxTokens,
          system: classifySystemPrompt,
          output_config: {
            ...outputConfig(config.classifyEffort),
            format: zodOutputFormat(classificationSchema),
          },
          messages: [{ role: "user", content: dataBlock(prompt, freshTag()) }],
        });

        const usage = toUsage(response.usage);

        // Check the stop reason before parsing. A refusal is billed and its
        // body need not match the schema.
        if (response.stop_reason === "refusal") {
          return { status: "refusal", usage };
        }
        if (response.stop_reason === "max_tokens") {
          lastFailure = { status: "unusable", reason: "ran out of output tokens", usage };
          continue;
        }
        if (schemaNotEnforced(response.stop_reason)) {
          lastFailure = { status: "unusable", reason: "output did not match the schema", usage };
          continue;
        }

        const parsed = classificationSchema.safeParse(jsonIn(response.content));
        if (!parsed.success) {
          lastFailure = { status: "unusable", reason: "output did not match the schema", usage };
          continue;
        }

        return { status: "ok", classification: parsed.data, usage };
      }

      return lastFailure ?? { status: "unusable", reason: "no response", usage: noUsage };
    },

    async *rewrite(input: RewriteInput): AsyncIterable<RewriteChunk> {
      const stream = client.messages.stream({
        model: config.rewriteModel,
        max_tokens: rewriteMaxTokens,
        system: rewriteSystemPrompt(input.product, input.rules),
        output_config: outputConfig(config.rewriteEffort),
        messages: [{ role: "user", content: dataBlock(input.prompt, freshTag()) }],
      });

      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          yield { type: "delta", text: event.delta.text };
        }
      }

      const final = await stream.finalMessage();
      if (final.stop_reason === "refusal") {
        yield { type: "refusal" };
        return;
      }
      yield {
        type: "end",
        usage: toUsage(final.usage),
        truncated: final.stop_reason === "max_tokens",
      };
    },
  };
}

export type ApiFailure = "rate_limited" | "quota" | "auth" | "bad_request" | "other";

/**
 * Sorts an API error by kind, using the SDK's typed classes rather than
 * matching on message text. Every kind shows the same short message to the
 * person; the kind exists so a counter can tell them apart (ADR D8).
 */
export function apiFailureKind(error: unknown): ApiFailure {
  if (error instanceof Anthropic.RateLimitError) return "rate_limited";
  if (error instanceof Anthropic.AuthenticationError) return "auth";
  if (error instanceof Anthropic.PermissionDeniedError) return "auth";
  if (error instanceof Anthropic.BadRequestError) return "bad_request";
  if (error instanceof Anthropic.APIError) {
    return error.status === 402 ? "quota" : "other";
  }
  return "other";
}
