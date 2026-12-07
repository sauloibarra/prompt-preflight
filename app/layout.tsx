import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Archivo, Source_Serif_4 } from "next/font/google";
import { meta as rulebookMeta } from "@rulebook/index";
import { productName } from "@/lib/config";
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

function formatVerified(iso: string): string {
  const parsed = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${structure.variable} ${prose.variable}`}>
      <body>
        <div className="page">
          <header className="masthead">
            <p className="wordmark">{productName}</p>
          </header>

          {children}

          <footer className="footer">
            <p>Unofficial. Not affiliated with or endorsed by Anthropic.</p>
            <p>
              <a href="/changelog">
                Rules v{rulebookMeta.version}, verified {formatVerified(rulebookMeta.verified)}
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
