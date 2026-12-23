import type { Metadata, Viewport } from "next";
import Link from "next/link";
import UsageBadge from "@/components/UsageBadge";
import "./globals.css";

// The site's public address, used for link previews in group chats.
// On Vercel it's filled in automatically from the production domain.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Overlap: find a time that works for everyone",
  description:
    "Pick some days, share one link, and everyone marks when they're free. No accounts. Free group scheduling that works great on phones.",
  openGraph: { siteName: "Overlap", type: "website" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4f46e5",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <nav className="topnav" aria-label="Site">
          <Link href="/#my-events">Your events</Link>
          <Link href="/suggest" className="suggest-link">
            💡 Suggest a feature
          </Link>
        </nav>
        {children}
        <footer className="site-footer">
          <Link href="/privacy">Privacy</Link> · <Link href="/security">Security</Link> ·{" "}
          <Link href="/suggest">Suggest a feature</Link>
        </footer>
        <UsageBadge />
      </body>
    </html>
  );
}
