import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function filesUnder(dir: string, extensions: string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      out.push(...filesUnder(path, extensions));
    } else if (extensions.some((ext) => path.endsWith(ext))) {
      out.push(path);
    }
  }
  return out;
}

const sourceFiles = [...filesUnder("app", [".ts", ".tsx"]), ...filesUnder("src", [".ts", ".tsx"])];

describe("guardrails that a reviewer would otherwise have to remember", () => {
  it("never renders anything as HTML, so a rewrite with a script tag is text", () => {
    const offenders = sourceFiles.filter((file) =>
      readFileSync(file, "utf8").includes("dangerouslySetInnerHTML"),
    );
    expect(offenders).toEqual([]);
  });

  it("never logs, because a log line is where prompt text would leak", () => {
    const offenders = sourceFiles.filter((file) => {
      const text = readFileSync(file, "utf8");
      return /\bconsole\.(log|info|debug|warn|error)\(/.test(text);
    });
    expect(offenders).toEqual([]);
  });

  it("writes the product name in one place only, so it changes in one edit", () => {
    const allowed = join("src", "lib", "config.ts");
    const offenders = sourceFiles.filter(
      (file) => file !== allowed && readFileSync(file, "utf8").includes('"Preflight"'),
    );
    expect(offenders).toEqual([]);
  });

  it("uses no Anthropic or Claude logo", () => {
    const offenders = sourceFiles.filter((file) => {
      const text = readFileSync(file, "utf8").toLowerCase();
      return text.includes("claude-logo") || text.includes("anthropic-logo");
    });
    expect(offenders).toEqual([]);
  });
});
