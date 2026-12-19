import type { Metadata } from "next";
import Script from "next/script";
import { Atkinson_Hyperlegible, IBM_Plex_Mono } from "next/font/google";
import { APP_DESCRIPTION, APP_NAME, APP_TAGLINE } from "@/lib/constants";
import { AuthSessionProvider } from "@/components/providers/AuthSessionProvider";
import "./globals.css";

/**
 * Fonts (next/font/google, self-hosted at build — never <link> tags):
 *   Atkinson Hyperlegible — body AND headings. Designed by the Braille
 *     Institute for low-vision and older readers: wide letterforms,
 *     large x-height, and strongly differentiated glyphs (l/I/1, O/0).
 *     Chosen following GOV.UK/Maine.gov accessibility guidance to prefer
 *     clarity-first sans fonts, with Verdana as the CSS fallback.
 *   IBM Plex Mono — pickup codes + countdown digits only.
 */
const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: "--font-atkinson",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} — ${APP_TAGLINE}`,
    template: `%s | ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#146350" },
    { media: "(prefers-color-scheme: dark)", color: "#071310" },
  ],
};

/**
 * Pre-hydration theme init (no FOUC): apply the stored choice, else the
 * OS preference, by toggling `.dark` on <html> before first paint.
 */
const themeInitScript = `
(function(){try{var t=window.localStorage.getItem('pharmalink-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <Script id="theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
      </head>
      <body
        className={`${atkinson.variable} ${plexMono.variable} font-sans antialiased`}
      >
        <AuthSessionProvider>{children}</AuthSessionProvider>
      </body>
    </html>
  );
}
