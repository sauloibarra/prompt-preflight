import Link from "next/link";
import { homeSiteName, homeSiteUrl, productName } from "@/lib/config";
import { MarkIcon } from "./icons";
import { ThemeToggle } from "./theme-toggle";

/**
 * The header every page shares: the wordmark back to the check, the way back
 * out to the site this tool is linked from, and the light and dark switch.
 */
export function Masthead() {
  return (
    <header className="masthead">
      <Link className="wordmark" href="/">
        <span className="wordmark-mark" aria-hidden="true">
          <MarkIcon />
        </span>
        {productName}
      </Link>
      <nav className="masthead-end" aria-label="Site">
        <a className="home-link" href={homeSiteUrl}>
          <span aria-hidden="true">&larr;</span> {homeSiteName}
        </a>
        <ThemeToggle />
      </nav>
    </header>
  );
}
