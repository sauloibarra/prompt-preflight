import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The light and dark themes are the stylesheet's own promise: every colour is a
 * token, every token has a value for both themes, and the text pairs stay
 * readable in each. A screen cannot be left unreadable in either mode if
 * nothing outside the token block names a colour.
 */
const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");

const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");

const tokenBlock = /\/\* tokens:start \*\/([\s\S]*?)\/\* tokens:end \*\//.exec(css)?.[1] ?? "";
const outsideTokens = css
  .replace(/\/\* tokens:start \*\/[\s\S]*?\/\* tokens:end \*\//, "")
  .replace(/\/\*[\s\S]*?\*\//g, "");
const tokensWithoutComments = tokenBlock.replace(/\/\*[\s\S]*?\*\//g, "");

type Pair = { light: string; dark: string };

/** `--name: light-dark(#aaaaaa, #bbbbbb);` for every hex token. */
function hexTokens(): Record<string, Pair> {
  const tokens: Record<string, Pair> = {};
  const pattern =
    /--([a-z0-9-]+):\s*light-dark\(\s*(#[0-9a-fA-F]{6})\s*,\s*(#[0-9a-fA-F]{6})\s*\)/g;
  for (const match of tokensWithoutComments.matchAll(pattern)) {
    const [, name, light, dark] = match;
    if (name !== undefined && light !== undefined && dark !== undefined) {
      tokens[name] = { light, dark };
    }
  }
  return tokens;
}

function channel(hex: string, start: number): number {
  const value = parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const tokens = hexTokens();

describe("the stylesheet's tokens", () => {
  it("finds the token block and reads the colours in it", () => {
    expect(tokenBlock.length).toBeGreaterThan(0);
    expect(Object.keys(tokens).length).toBeGreaterThanOrEqual(12);
  });

  it("gives every colour token a different value in light and dark", () => {
    for (const [name, pair] of Object.entries(tokens)) {
      expect(pair.light.toLowerCase(), `--${name} is the same in both themes`).not.toBe(
        pair.dark.toLowerCase(),
      );
    }
  });

  it("names no colour outside the token block", () => {
    const literals = outsideTokens.match(
      /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\(|:\s*(?:white|black)\b/g,
    );
    expect(literals, "a colour is written outside the tokens").toBeNull();
  });

  it("uses only tokens that exist", () => {
    const defined = new Set(
      [...withoutComments.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]),
    );
    // Set from outside the stylesheet: the two next/font families, and the
    // per-block animation turn the component writes inline.
    const outside = new Set(["--font-structure", "--font-prose", "--i"]);
    const used = [...withoutComments.matchAll(/var\((--[a-z0-9-]+)/g)].map((match) => match[1]);
    const missing = used.filter(
      (name) => name !== undefined && !defined.has(name) && !outside.has(name),
    );
    expect(missing).toEqual([]);
  });

  it("switches theme from data-theme and still follows the system without it", () => {
    expect(css).toContain("color-scheme: light dark");
    expect(css).toContain(':root[data-theme="light"]');
    expect(css).toContain(':root[data-theme="dark"]');
  });
});

/** Text on the surfaces it is actually drawn on. 4.5 is the WCAG AA floor for body text. */
const readable: Array<[text: string, on: string]> = [
  ["ink", "paper"],
  ["ink", "surface"],
  ["ink", "surface-2"],
  ["muted", "paper"],
  ["muted", "surface"],
  ["muted", "surface-2"],
  ["muted", "glow"],
  ["accent", "paper"],
  ["accent", "surface"],
  ["accent", "surface-2"],
  ["accent-strong", "accent-soft"],
  ["accent-strong", "surface"],
  ["on-accent", "accent"],
  ["on-accent", "accent-strong"],
  ["caution", "paper"],
  ["caution", "surface"],
  ["caution", "caution-soft"],
];

describe("readability in both themes", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const [text, on] of readable) {
      it(`${text} on ${on} is readable in ${theme}`, () => {
        const foreground = tokens[text]?.[theme];
        const background = tokens[on]?.[theme];
        expect(foreground, `--${text} is missing`).toBeDefined();
        expect(background, `--${on} is missing`).toBeDefined();
        if (foreground === undefined || background === undefined) return;
        expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe("motion", () => {
  it("stops animating for people who ask for less motion", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    // Without this, an endless animation squeezed to 0.01ms would strobe.
    expect(css).toMatch(/animation-iteration-count:\s*1\s*!important/);
  });

  it("keeps every transition and one-time animation under 400ms", () => {
    const milliseconds = (value: string) =>
      [...value.matchAll(/(\d+(?:\.\d+)?)ms\b/g)].map((match) => Number(match[1]));

    // The two timing tokens, then each animation that plays once. Endless ones
    // (spinner, shimmer, caret) are loops, not a delay anyone waits on.
    const tokenTimes = [...withoutComments.matchAll(/--(?:quick|medium):\s*([^;]+);/g)].flatMap(
      (match) => milliseconds(match[1] ?? ""),
    );
    const onceTimes = [...withoutComments.matchAll(/(?<![-\w])animation:\s*([^;]+);/g)]
      .map((match) => match[1] ?? "")
      .filter((value) => !value.includes("infinite"))
      .flatMap(milliseconds);

    expect(tokenTimes.length).toBeGreaterThan(0);
    expect(onceTimes.length).toBeGreaterThan(0);
    expect([...tokenTimes, ...onceTimes].filter((ms) => ms >= 400)).toEqual([]);
  });
});
