"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import type { AnalyzeEvent } from "@/lib/analyze";
import { maxPromptChars } from "@/lib/config";
import { isLinkable, sourceTag } from "@/lib/source-tag";
import { formatDate } from "@/lib/freshness";
import type { CitedSource, Decision, Pick } from "@/lib/types";
import type { Example } from "./example";

type Phase = "example" | "checking" | "result";

type Shown = {
  decision: Decision | null;
  rewrittenPrompt: string;
  fillIn: string[];
  rewriteNotes: string[];
  assumptions: string[];
  notice: string | null;
  error: string | null;
};

const empty: Shown = {
  decision: null,
  rewrittenPrompt: "",
  fillIn: [],
  rewriteNotes: [],
  assumptions: [],
  notice: null,
  error: null,
};

/** The source behind a line, or nothing if the line cites no rule. */
function citedSource(pick: Pick, sources: Record<string, CitedSource>): CitedSource | undefined {
  const id = pick.ruleIds.find((ruleId) => sources[ruleId] !== undefined);
  return id === undefined ? undefined : sources[id];
}

/** Model output is rendered as text, never as markup (ADR D9). */
function Source({ pick, sources }: { pick: Pick; sources: Record<string, CitedSource> }) {
  const source = citedSource(pick, sources);
  if (source === undefined) return null;

  const tag = sourceTag(source);
  if (!isLinkable(source)) return <span className="reading-source">{tag}</span>;

  return (
    <a
      className="reading-source"
      href={source.url}
      target="_blank"
      rel="noreferrer noopener"
      title={source.title}
    >
      {tag}
    </a>
  );
}

/**
 * A rule nobody has checked for 45 days says so on the line it decided, rather
 * than being quietly served as current (ADR D4, SPEC 7, M5).
 */
function staleNote(pick: Pick, sources: Record<string, CitedSource>): string | null {
  const source = citedSource(pick, sources);
  if (source === undefined || !source.stale) return null;
  return `Last checked ${formatDate(source.lastVerified)}, so it may be out of date.`;
}

function Reading({
  label,
  pick,
  sources,
}: {
  label: string;
  pick: Pick | null;
  sources: Record<string, CitedSource>;
}) {
  if (pick === null) return null;
  const stale = staleNote(pick, sources);
  return (
    <div className="reading">
      <span className="reading-label">{label}</span>
      <span className="reading-value">{pick.label}</span>
      <Source pick={pick} sources={sources} />
      <p className="reading-why">{pick.why}</p>
      {pick.firstStep === undefined ? null : <p className="reading-step">{pick.firstStep}</p>}
      {stale === null ? null : <p className="reading-stale">{stale}</p>}
    </div>
  );
}

function PickList({
  title,
  picks,
  sources,
  tone,
}: {
  title: string;
  picks: Pick[];
  sources: Record<string, CitedSource>;
  tone?: "caution";
}) {
  if (picks.length === 0) return null;
  return (
    <section className={tone === "caution" ? "panel panel-caution" : "panel"}>
      <div className="panel-head">
        <h2 className="panel-title">{title}</h2>
      </div>
      <ul className="list">
        {picks.map((pick) => {
          const stale = staleNote(pick, sources);
          return (
            <li key={pick.ruleIds.join("-")}>
              <span className="item-label">{pick.label}</span>
              <span className="item-why">{pick.why}</span>
              {pick.firstStep === undefined ? null : (
                <span className="item-step">{pick.firstStep}</span>
              )}
              {stale === null ? null : <span className="item-stale">{stale}</span>}{" "}
              <Source pick={pick} sources={sources} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function CheckForm({ example }: { example: Example }) {
  const [prompt, setPrompt] = useState("");
  const [phase, setPhase] = useState<Phase>("example");
  const [shown, setShown] = useState<Shown>(empty);
  const [copied, setCopied] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const over = prompt.length > maxPromptChars;
  const canSubmit = prompt.trim().length > 0 && !over && phase !== "checking";

  const showingExample = phase === "example";
  const decision = showingExample ? example.decision : shown.decision;
  const rewrittenPrompt = showingExample ? example.rewrittenPrompt : shown.rewrittenPrompt;
  const fillIn = showingExample ? example.fillIn : shown.fillIn;
  const rewriteNotes = showingExample ? example.rewriteNotes : shown.rewriteNotes;
  const assumptions = showingExample ? example.assumptions : shown.assumptions;

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(rewrittenPrompt);
      setCopied(true);
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2_000);
    } catch {
      setAnnouncement("Copying failed. Select the text and copy it yourself.");
    }
  }, [rewrittenPrompt]);

  async function check(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;

    setPhase("checking");
    setShown(empty);
    setCopied(false);
    setAnnouncement("Checking your prompt.");

    let next: Shown = { ...empty };

    const apply = (change: Partial<Shown>) => {
      next = { ...next, ...change };
      setShown(next);
    };

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      const body = response.body;
      if (body === null) throw new Error("no body");

      const reader = body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line.trim().length === 0) continue;
          let event: AnalyzeEvent;
          try {
            event = JSON.parse(line) as AnalyzeEvent;
          } catch {
            continue;
          }

          if (event.type === "verdict") {
            apply({ decision: event.decision });
            const parts = [event.decision.product?.label, event.decision.model?.label]
              .filter((part): part is string => part !== undefined)
              .join(", ");
            setAnnouncement(parts.length > 0 ? `Verdict ready. ${parts}.` : "Verdict ready.");
          } else if (event.type === "rewrite_delta") {
            apply({ rewrittenPrompt: next.rewrittenPrompt + event.text });
          } else if (event.type === "notice") {
            apply({ notice: event.text });
            setAnnouncement(event.text);
          } else if (event.type === "done") {
            apply({
              rewrittenPrompt: event.rewrittenPrompt || next.rewrittenPrompt,
              fillIn: event.fillIn,
              rewriteNotes: event.rewriteNotes,
              assumptions: event.assumptions,
            });
            setAnnouncement("Your better prompt is ready.");
          } else {
            // An error means drop whatever streamed. A refusal must not leave
            // half a rewrite on screen (SPEC 6.3).
            apply({ ...empty, error: event.text });
            setAnnouncement(event.text);
          }
        }
      }
    } catch {
      apply({ ...empty, error: "Preflight is resting. Try again later." });
      setAnnouncement("Preflight is resting. Try again later.");
    } finally {
      setPhase("result");
    }
  }

  return (
    <main>
      <form className="composer" onSubmit={check}>
        <label className="lede" htmlFor="prompt">
          Check your prompt before you send it.
        </label>

        <textarea
          id="prompt"
          name="prompt"
          className="field"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Paste the prompt you were about to send to Claude."
          disabled={phase === "checking"}
          aria-describedby="handling counter"
          spellCheck={false}
        />

        <div className="composer-foot">
          <p className="handling" id="handling">
            Do not paste passwords, keys or private data.
          </p>
          <div className="composer-actions">
            <span className="counter" id="counter" data-over={over}>
              {over
                ? `${(prompt.length - maxPromptChars).toLocaleString()} over the limit`
                : `${prompt.length.toLocaleString()} of ${maxPromptChars.toLocaleString()}`}
            </span>
            <button className="submit" type="submit" disabled={!canSubmit}>
              {phase === "checking" ? "Checking" : "Check my prompt"}
            </button>
          </div>
        </div>
      </form>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="result" aria-busy={phase === "checking"}>
        {showingExample ? (
          <p className="result-mark">
            An example, so you can see what comes back. Nothing was sent.
          </p>
        ) : null}

        {shown.error === null ? null : (
          <p className="notice notice-caution" role="alert">
            {shown.error}
          </p>
        )}

        {shown.notice === null ? null : <p className="notice">{shown.notice}</p>}

        {decision === null ? null : (
          <>
            <div className="readout">
              <Reading label="Use" pick={decision.product} sources={decision.sources} />
              <Reading label="Model" pick={decision.model} sources={decision.sources} />
              <Reading label="Effort" pick={decision.effort} sources={decision.sources} />
            </div>

            {rewrittenPrompt.length === 0 ? null : (
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">Better prompt</h2>
                  <button className="copy" type="button" onClick={copy}>
                    {copied ? "Copied" : "Copy prompt"}
                  </button>
                </div>
                <pre className="rewrite">{rewrittenPrompt}</pre>
              </section>
            )}

            {fillIn.length === 0 ? null : (
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">Fill in before you send</h2>
                </div>
                <ul className="list">
                  {fillIn.map((blank) => (
                    <li key={blank} className="blank">
                      [{blank}]
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {rewriteNotes.length === 0 ? null : (
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">What changed</h2>
                </div>
                <ul className="list">
                  {rewriteNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </section>
            )}

            <PickList title="Make it stick" picks={decision.upgrades} sources={decision.sources} />
            <PickList
              title="Watch out"
              picks={decision.warnings}
              sources={decision.sources}
              tone="caution"
            />
            <PickList title="Worth knowing" picks={decision.notes} sources={decision.sources} />

            {assumptions.length === 0 && decision.alternate === undefined ? null : (
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">What Preflight guessed</h2>
                </div>
                <ul className="list">
                  {assumptions.map((assumption) => (
                    <li key={assumption}>{assumption}</li>
                  ))}
                  {decision.alternate === undefined ? null : (
                    <li>
                      <span className="item-label">{decision.alternate.label}</span>
                      <span className="item-why">{decision.alternate.why}</span>
                    </li>
                  )}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
