"use client";

import { useCallback, useLayoutEffect, useSyncExternalStore } from "react";
import { otherTheme, parseTheme, resolveTheme, themeKey, type Theme } from "@/lib/theme";
import { MoonIcon, SunIcon } from "./icons";

const root = () => document.documentElement;

function readStored(): string | null {
  try {
    return localStorage.getItem(themeKey);
  } catch {
    return null;
  }
}

function systemPrefersDark(): boolean {
  try {
    return matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

/** The page's `data-theme` attribute is the single source of truth. */
function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(root(), { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const current = (): Theme | null => parseTheme(root().getAttribute("data-theme"));

/** The server cannot know the visitor's theme, so it renders the neutral state. */
const onServer = (): Theme | null => null;

/**
 * A light and dark switch that lives in the masthead.
 *
 * The page-head script has already put the right theme on `<html>` before the
 * first paint. This component only changes it when asked, and remembers the
 * choice. How it looks is drawn by the stylesheet from that same attribute, so
 * the switch is right from the first paint too.
 */
export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, current, onServer);

  // Development re-mounts the page and clears the attribute the head script
  // set. Putting it back is a no-op in production. The stylesheet also follows
  // the operating system when the attribute is absent, so nothing is left bare.
  useLayoutEffect(() => {
    if (current() === null) {
      root().setAttribute("data-theme", resolveTheme(readStored(), systemPrefersDark()));
    }

    // With no saved choice the page follows the operating system as it changes.
    const query = matchMedia("(prefers-color-scheme: dark)");
    const follow = () => {
      if (parseTheme(readStored()) === null) {
        root().setAttribute("data-theme", query.matches ? "dark" : "light");
      }
    };
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, []);

  const toggle = useCallback(() => {
    const next = otherTheme(current() ?? resolveTheme(readStored(), systemPrefersDark()));
    root().setAttribute("data-theme", next);
    try {
      localStorage.setItem(themeKey, next);
    } catch {
      // Storage is blocked. The choice still applies until the page closes.
    }
  }, []);

  return (
    <button
      type="button"
      className="theme-toggle"
      role="switch"
      aria-checked={theme === "dark"}
      aria-label="Dark mode"
      title="Switch between light and dark"
      onClick={toggle}
    >
      <span className="theme-thumb" aria-hidden="true" />
      <span className="theme-icon theme-icon-light">
        <SunIcon />
      </span>
      <span className="theme-icon theme-icon-dark">
        <MoonIcon />
      </span>
    </button>
  );
}
