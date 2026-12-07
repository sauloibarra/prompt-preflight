import Link from "next/link";
import { productName, readHomeSite, type HomeSite } from "@/lib/config";
import { MarkIcon } from "./icons";
import { ThemeToggle } from "./theme-toggle";

/**
 * The header every page shares: the wordmark back to the check, the way back
 * out to the site this tool is linked from, and the light and dark switch.
 *
 * The way out appears only where the host says where it goes, so a fork of
 * this public repository ships a header with no link rather than one pointing
 * at somebody else's site.
 */
export function Masthead({ homeSite = readHomeSite() }: { homeSite?: HomeSite | undefined }) {
  return (
    <header className="masthead">
      <Link className="wordmark" href="/">
        <span className="wordmark-mark" aria-hidden="true">
          <MarkIcon />
        </span>
        {productName}
      </Link>
      <div className="masthead-end">
        {homeSite !== undefined && (
          <nav aria-label="Site">
            <a className="home-link" href={homeSite.url}>
              <span aria-hidden="true">&larr;</span> {homeSite.name}
            </a>
          </nav>
        )}
        <ThemeToggle />
      </div>
    </header>
  );
}
