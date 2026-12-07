import Anthropic from "@anthropic-ai/sdk";
import { analyze, type AnalyzeEvent } from "@/lib/analyze";
import { createAnalyst } from "@/lib/claude";
import { maxPromptChars } from "@/lib/config";
import { readModelConfig } from "@/lib/env";
import { messages } from "@/lib/messages";

/** The SDK needs Node, and the response streams, so nothing is cached. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Call 2 streams, so allow for a slow rewrite without cutting it off. */
export const maxDuration = 60;

/** A body far larger than the input limit is refused before it is read. */
const maxBodyBytes = 64 * 1024;

const encoder = new TextEncoder();

function line(event: AnalyzeEvent): Uint8Array {
  return encoder.encode(`${JSON.stringify(event)}\n`);
}

function streamed(events: AsyncIterable<AnalyzeEvent>): Response {
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of events) {
          controller.enqueue(line(event));
        }
      } catch {
        // Never surface an exception to the browser. The output area gets a
        // short message and no stack trace (SPEC 6.3).
        controller.enqueue(line({ type: "error", text: messages.resting }));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      // Stops a proxy buffering the stream, which would hide the verdict until
      // the rewrite finished.
      "x-accel-buffering": "no",
    },
  });
}

function single(event: AnalyzeEvent, status: number): Response {
  return new Response(`${JSON.stringify(event)}\n`, {
    status,
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function POST(request: Request): Promise<Response> {
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
    return single({ type: "error", text: messages.tooLong }, 413);
  }

  let prompt = "";
  try {
    const body: unknown = await request.json();
    if (typeof body === "object" && body !== null && "prompt" in body) {
      const value = (body as { prompt: unknown }).prompt;
      if (typeof value === "string") prompt = value;
    }
  } catch {
    return single({ type: "error", text: messages.notAPrompt }, 400);
  }

  if (prompt.length > maxPromptChars) {
    return single({ type: "error", text: messages.tooLong }, 413);
  }

  // The key and the model ids come from the environment (ADR D6, D9). A
  // missing one is a server problem, so say nothing about it to the browser.
  let analyst;
  try {
    analyst = createAnalyst(new Anthropic(), readModelConfig());
  } catch {
    return single({ type: "error", text: messages.resting }, 503);
  }

  return streamed(analyze(prompt, analyst));
}
