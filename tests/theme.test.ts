import { describe, expect, it } from "vitest";
import { otherTheme, parseTheme, resolveTheme, themeKey, themeScript } from "@/lib/theme";

/**
 * Stand-ins for the browser, so the page-head script can be run in a test and
 * checked against `resolveTheme`, the function it has to agree with.
 */
function runScript(options: {
  stored?: string | null;
  storageThrows?: boolean;
  systemDark?: boolean;
  matchMediaThrows?: boolean;
}): string | null {
  let applied: string | null = null;

  const document = {
    documentElement: {
      setAttribute(name: string, value: string) {
        if (name === "data-theme") applied = value;
      },
    },
  };
  const localStorage = {
    getItem(key: string) {
      if (options.storageThrows) throw new Error("storage blocked");
      return key === themeKey ? (options.stored ?? null) : null;
    },
  };
  const matchMedia = (query: string) => {
    if (options.matchMediaThrows) throw new Error("no matchMedia");
    return { matches: query.includes("dark") && options.systemDark === true };
  };

  new Function("document", "localStorage", "matchMedia", themeScript)(
    document,
    localStorage,
    matchMedia,
  );
  return applied;
}

describe("theme helpers", () => {
  it("accepts only the two words", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("Dark")).toBeNull();
    expect(parseTheme("")).toBeNull();
    expect(parseTheme(null)).toBeNull();
    expect(parseTheme(undefined)).toBeNull();
    expect(parseTheme({ theme: "dark" })).toBeNull();
  });

  it("lets a saved choice win over the operating system", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("follows the operating system when nothing valid is saved", () => {
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(null, false)).toBe("light");
    expect(resolveTheme("sepia", true)).toBe("dark");
  });

  it("flips between the two", () => {
    expect(otherTheme("light")).toBe("dark");
    expect(otherTheme("dark")).toBe("light");
  });
});

describe("the page-head script", () => {
  it("applies the saved choice", () => {
    expect(runScript({ stored: "dark", systemDark: false })).toBe("dark");
    expect(runScript({ stored: "light", systemDark: true })).toBe("light");
  });

  it("follows the operating system when nothing is saved", () => {
    expect(runScript({ stored: null, systemDark: true })).toBe("dark");
    expect(runScript({ stored: null, systemDark: false })).toBe("light");
  });

  it("ignores a stored value that is not a theme", () => {
    expect(runScript({ stored: "purple", systemDark: true })).toBe("dark");
    expect(runScript({ stored: "purple", systemDark: false })).toBe("light");
  });

  it("still sets a theme when storage is blocked", () => {
    expect(runScript({ storageThrows: true, systemDark: true })).toBe("dark");
    expect(runScript({ storageThrows: true, systemDark: false })).toBe("light");
  });

  it("falls back to light when the browser cannot report a preference", () => {
    expect(runScript({ stored: null, matchMediaThrows: true })).toBe("light");
  });

  it("agrees with resolveTheme for every combination", () => {
    for (const stored of ["light", "dark", null, "nonsense"]) {
      for (const systemDark of [true, false]) {
        expect(runScript({ stored, systemDark })).toBe(resolveTheme(stored, systemDark));
      }
    }
  });

  it("stores and reads nothing but the theme key", () => {
    expect(themeScript).toContain(themeKey);
    expect(themeScript).not.toMatch(/prompt|rewrite/i);
  });
});
