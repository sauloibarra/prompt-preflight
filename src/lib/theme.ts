/**
 * The light or dark choice.
 *
 * The only thing the site keeps in the browser between visits is this one word,
 * "light" or "dark", under one key. Never a prompt, never a rewrite (ADR D8).
 */
export type Theme = "light" | "dark";

export const themeKey = "preflight-theme";

/** A stored value, or null when it is missing or not one of the two words. */
export function parseTheme(value: unknown): Theme | null {
  return value === "light" || value === "dark" ? value : null;
}

/** A saved choice wins. With none, follow the operating system. */
export function resolveTheme(stored: unknown, systemPrefersDark: boolean): Theme {
  return parseTheme(stored) ?? (systemPrefersDark ? "dark" : "light");
}

export function otherTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

/**
 * Runs in the page head, before the first paint, so the right theme is on the
 * page before anything is drawn and there is no flash. It is plain text because
 * it has to run before React does. It does the same thing as `resolveTheme`,
 * and the tests run it against stand-ins to prove that.
 */
export const themeScript = `(function(){var t=null;try{t=localStorage.getItem(${JSON.stringify(themeKey)})}catch(e){}if(t!=="light"&&t!=="dark"){var d=false;try{d=matchMedia("(prefers-color-scheme: dark)").matches}catch(e){}t=d?"dark":"light"}document.documentElement.setAttribute("data-theme",t)})()`;
