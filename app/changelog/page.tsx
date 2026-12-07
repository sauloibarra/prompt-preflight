import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { allRules, meta as rulebookMeta } from "@rulebook/index";
import { OWN_AUTHOR } from "@rulebook/sources";
import { productName } from "@/lib/config";
import { formatDate, staleRules } from "@/lib/freshness";

/**
 * Which rules have gone stale depends on the date, not on a deploy, so the
 * page is rebuilt hourly rather than frozen at build time (ADR D4).
 */
export const revalidate = 3600;

export const metadata: Metadata = {
  title: `Rules v${rulebookMeta.version} | ${productName}`,
  description: "What the advice rests on, when it was last checked, and what changed.",
};

function changelog(): string {
  try {
    return readFileSync(join(process.cwd(), "CHANGELOG.md"), "utf8");
  } catch {
    return "";
  }
}

export default function Changelog() {
  const tiers = {
    docs: allRules.filter((rule) => rule.source.tier === 1 && rule.source.author === undefined),
    own: allRules.filter((rule) => rule.source.author === OWN_AUTHOR),
    staff: allRules.filter((rule) => rule.source.tier === 2),
    community: allRules.filter((rule) => rule.source.tier === 3),
  };

  const stale = staleRules(allRules);

  return (
    <main className="prose">
      <h1>
        Rules v{rulebookMeta.version}, verified {formatDate(rulebookMeta.verified)}
      </h1>

      <p>
        {productName} gives advice from a written set of rules, not from a model&rsquo;s opinion. A
        model reads your prompt and describes it; plain code then maps that description to a
        recommendation using the {allRules.length} rules below. The same prompt gets the same answer
        every time, and every rule carries the page it came from.
      </p>

      <h2>What the {allRules.length} rules rest on</h2>

      <ul>
        <li>
          {tiers.docs.length} from Anthropic&rsquo;s documentation and Help Center. These are the
          only ones allowed to decide which product, model or effort level you see.
        </li>
        <li>
          {tiers.staff.length} from Anthropic&rsquo;s blog and Academy. These shape suggestions and
          the rewrite, and never decide the verdict.
        </li>
        <li>{tiers.community.length} from named community experts, shown as opinion only.</li>
        <li>
          {tiers.own.length} are {productName}&rsquo;s own rules about how a rewrite should be
          written. They are marked as such rather than dressed up as somebody else&rsquo;s advice.
        </li>
      </ul>

      <p>
        A rule nobody has checked for 45 days is marked as possibly out of date, here and on the
        line of the verdict it decided. Rules change through a pull request, never at runtime, so
        what you see here is what ran.
      </p>

      {stale.length === 0 ? (
        <p>Every rule was checked within the last 45 days.</p>
      ) : (
        <>
          <p className="stale-warning">
            {stale.length === 1
              ? "One rule has not been checked for more than 45 days:"
              : `${stale.length} rules have not been checked for more than 45 days:`}
          </p>
          <ul>
            {stale.map((rule) => (
              <li key={rule.id}>
                {rule.label}, last checked {formatDate(rule.lastVerified)}.
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>History</h2>

      <pre className="rewrite">{changelog()}</pre>

      <p>
        <a href="/">Back to the check</a>
      </p>
    </main>
  );
}
