import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeToggle } from "../app/theme-toggle";

/**
 * The server cannot know which theme a visitor has, so the switch renders in
 * its neutral state and the stylesheet draws it from `data-theme`, which the
 * page-head script sets before the first paint.
 */
describe("the light and dark switch", () => {
  const html = renderToStaticMarkup(<ThemeToggle />);

  it("is a labelled switch a keyboard and a screen reader can use", () => {
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-label="Dark mode"');
    expect(html).toContain('type="button"');
  });

  it("renders unchecked on the server, so hydration agrees", () => {
    expect(html).toContain('aria-checked="false"');
  });

  it("carries both icons, so either theme shows the right one from the first paint", () => {
    expect(html).toContain("theme-icon-light");
    expect(html).toContain("theme-icon-dark");
  });
});
