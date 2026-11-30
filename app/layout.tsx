import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { ConnectGate } from "@/components/auth/connect-gate";
import { readKiteConfig } from "@/lib/config";
import { SESSION_COOKIE, getSessionSecret, requestDesk, verifySessionCookie } from "@/lib/session/store";
import "./globals.css";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "NIFTY Risk Lab",
  description: "Read-only Zerodha analytics for NIFTY option scenario P&L and Greeks.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const theme = jar.get("nrl-theme")?.value;
  const dark = theme !== "light";
  const sid = jar.get(SESSION_COOKIE)?.value ?? null;
  const desk = sid
    ? requestDesk(new Request("https://nifty-risk-lab.local/", { headers: { cookie: `${SESSION_COOKIE}=${encodeURIComponent(sid)}` } }))
    : null;
  const identified = sid ? verifySessionCookie(sid, getSessionSecret().secret) : null;

  return (
    <html
      lang="en"
      className={[dark ? "dark" : "", sans.variable, mono.variable].filter(Boolean).join(" ")}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased" suppressHydrationWarning>
        {desk ? children : <ConnectGate configured={Boolean(readKiteConfig())} expired={Boolean(identified)} />}
      </body>
    </html>
  );
}
