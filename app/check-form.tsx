"use client";

import { useCallback, useRef, useState, type CSSProperties, type FormEvent } from "react";
import type { AnalyzeEvent } from "@/lib/analyze";
import { maxPromptChars } from "@/lib/config";
import { isLinkable, sourceTag } from "@/lib/source-tag";
import { formatDate } from "@/lib/freshness";
import type { CitedSource, Decision, Pick } from "@/lib/types";
import type { Example } from "./example";
import { CheckIcon, CopyIcon, SendIcon, ShieldIcon } from "./icons";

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

/**
 * Each block that arrives takes its turn: a custom property the stylesheet turns
 * into a short delay. Only live results use it, so the example is still on first
 * paint and does not animate.
 */
function turn(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

function Reading({
  label,
  pick,
  sources,
  index,
  live,
}: {
  label: string;
  pick: Pick | null;
  sources: Record<string, CitedSource>;
  index: number;
  live: boolean;
}) {
  if (pick === null) return null;
  const stale = staleNote(pick, sources);
  return (
    <div className={live ? "reading reveal" : "reading"} style={turn(index)}>
      <div className="reading-head">
        <span className="reading-label">{label}</span>
        <Source pick={pick} sources={sources} />
      </div>
      <span className="reading-value">{pick.label}</span>
      <p className="reading-why">{pick.why}</p>
      {pick.firstStep === undefined ? null : <p className="reading-step">{pick.firstStep}</p>}
      {stale === null ? null : <p className="reading-stale">{stale}</p>}
    </div>
  );
}

/** Stands in for the three answers while the check is running. */
function ReadingSkeleton({ index }: { index: number }) {
  return (
    <div className="reading reveal" style={turn(index)} aria-hidden="true">
      <span className="skeleton skeleton-label" />
      <span className="skeleton skeleton-value" />
      <span className="skeleton skeleton-line" />
      <span className="skeleton skeleton-line skeleton-short" />
    </div>
  );
}

function PickList({
  title,
  picks,
  sources,
  tone,
  index,
  live,
}: {
  title: string;
  picks: Pick[];
  sources: Record<string, CitedSource>;
  tone?: "caution";
  index: number;
  live: boolean;
}) {
  if (picks.length === 0) return null;
  const classes = ["panel", tone === "caution" ? "panel-caution" : "", live ? "reveal" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <section className={classes} style={turn(index)}>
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
  const checking = phase === "checking";
  const live = !showingExample;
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

  const reveal = (extra = "") => ["panel", extra, live ? "reveal" : ""].filter(Boolean).join(" ");

  return (
    <main>
      <header className="hero">
        <h1 className="hero-title">Check your prompt before you send it.</h1>
        <p className="hero-sub">
          Paste a prompt to see which product, model and effort level fits, plus a rewrite that is
          more likely to work first time.
        </p>
      </header>

      <form
        className="composer"
        onSubmit={check}
        data-filled={prompt.length > 0}
        data-busy={checking}
      >
        <div className="card">
          <div className="card-head">
            <label className="card-label" htmlFor="prompt">
              Your prompt
            </label>
            <p className="handling" id="handling">
              <ShieldIcon />
              Do not paste passwords, keys or private data.
            </p>
          </div>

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

          <div className="drawer">
            <div className="drawer-inner">
              <div className="card-foot">
                <span className="counter" id="counter" data-over={over}>
                  {over
                    ? `${(prompt.length - maxPromptChars).toLocaleString()} over the limit`
                    : `${prompt.length.toLocaleString()} of ${maxPromptChars.toLocaleString()}`}
                </span>
                <button className="submit" type="submit" disabled={!canSubmit}>
                  {checking ? <span className="spinner" aria-hidden="true" /> : null}
                  {checking ? "Checking" : "Check my prompt"}
                  {checking ? null : <SendIcon />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="result" data-example={showingExample} aria-busy={checking}>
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

        {checking && decision === null ? (
          <div className="readout">
            <ReadingSkeleton index={0} />
            <ReadingSkeleton index={1} />
            <ReadingSkeleton index={2} />
          </div>
        ) : null}

        {decision === null ? null : (
          <>
            <div className="readout">
              <Reading
                label="Use"
                pick={decision.product}
                sources={decision.sources}
                index={0}
                live={live}
              />
              <Reading
                label="Model"
                pick={decision.model}
                sources={decision.sources}
                index={1}
                live={live}
              />
              <Reading
                label="Effort"
                pick={decision.effort}
                sources={decision.sources}
                index={2}
                live={live}
              />
            </div>

            <div className="panels">
              {rewrittenPrompt.length === 0 ? (
                checking ? (
                  <section className={reveal("panel-wide panel-rewrite")} style={turn(3)}>
                    <div className="panel-head">
                      <h2 className="panel-title">Better prompt</h2>
                    </div>
                    <div className="skeleton-block" aria-hidden="true">
                      <span className="skeleton skeleton-line" />
                      <span className="skeleton skeleton-line" />
                      <span className="skeleton skeleton-line skeleton-short" />
                    </div>
                  </section>
                ) : null
              ) : (
                <section className={reveal("panel-wide panel-rewrite")} style={turn(3)}>
                  <div className="panel-head">
                    <h2 className="panel-title">Better prompt</h2>
                    <button className="copy" type="button" onClick={copy} data-copied={copied}>
                      {copied ? <CheckIcon /> : <CopyIcon />}
                      {copied ? "Copied" : "Copy prompt"}
                    </button>
                  </div>
                  <pre className="rewrite">
                    {rewrittenPrompt}
                    {checking ? <span className="caret" aria-hidden="true" /> : null}
                  </pre>
                </section>
              )}

              {fillIn.length === 0 ? null : (
                <section className={reveal("panel-wide")} style={turn(4)}>
                  <div className="panel-head">
                    <h2 className="panel-title">Fill in before you send</h2>
                  </div>
                  <ul className="chips">
                    {fillIn.map((blank) => (
                      <li key={blank} className="blank">
                        [{blank}]
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {rewriteNotes.length === 0 ? null : (
                <section className={reveal()} style={turn(5)}>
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

              <PickList
                title="Make it stick"
                picks={decision.upgrades}
                sources={decision.sources}
                index={6}
                live={live}
              />
              <PickList
                title="Watch out"
                picks={decision.warnings}
                sources={decision.sources}
                tone="caution"
                index={7}
                live={live}
              />
              <PickList
                title="Worth knowing"
                picks={decision.notes}
                sources={decision.sources}
                index={8}
                live={live}
              />

              {assumptions.length === 0 && decision.alternate === undefined ? null : (
                <section className={reveal()} style={turn(9)}>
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
            </div>
          </>
        )}
      </div>
    </main>
  );
}
