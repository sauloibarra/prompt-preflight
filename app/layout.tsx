import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Archivo, Source_Serif_4 } from "next/font/google";
import { meta as rulebookMeta } from "@rulebook/index";
import { productName } from "@/lib/config";
import { formatDate } from "@/lib/freshness";
import { themeScript } from "@/lib/theme";
import { MarkIcon } from "./icons";
import { ThemeToggle } from "./theme-toggle";
import "./globals.css";

/**
 * Two families, clearly distinct, and deliberately the opposite way round from
 * the usual pairing: the grotesque carries structure and the readings, the
 * serif carries the explanation. Advice should read as considered.
 */
const structure = Archivo({
  subsets: ["latin"],
  variable: "--font-structure",
  display: "swap",
});

const prose = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-prose",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${productName}: check your prompt before you send it`,
  description:
    "Paste a prompt and see which Claude product, model and effort level fits, plus a rewrite that is more likely to work first time. Advice only. Unofficial.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme script sets data-theme before the first paint, so the attribute
    // differs from the server's HTML by design and React is told to accept it.
    <html lang="en" className={`${structure.variable} ${prose.variable}`} suppressHydrationWarning>
      <head>
        <script>{themeScript}</script>
      </head>
      <body>
        <div className="page">
          <header className="masthead">
            <Link className="wordmark" href="/">
              <span className="wordmark-mark" aria-hidden="true">
                <MarkIcon />
              </span>
              {productName}
            </Link>
            <ThemeToggle />
          </header>

          {children}

          <footer className="footer">
            <p>Unofficial. Not affiliated with or endorsed by Anthropic.</p>
            <p>
              <a href="/changelog">
                Rules v{rulebookMeta.version}, verified {formatDate(rulebookMeta.verified)}
              </a>
              {". "}
              <a href="/privacy">What happens to your prompt</a>
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
