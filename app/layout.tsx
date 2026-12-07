import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { productName } from "@/lib/config";

export const metadata: Metadata = {
  title: productName,
  description: "Check your prompt before you send it. Advice only. Unofficial.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer>
          <p>Unofficial. Not affiliated with or endorsed by Anthropic.</p>
        </footer>
      </body>
    </html>
  );
}
