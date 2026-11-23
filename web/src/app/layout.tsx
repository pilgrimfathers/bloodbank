import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AuthProvider } from "@/lib/auth";
import { LanguageProvider } from "@/i18n";
import "./globals.css";

// One family for the whole console; the Malayalam cut also covers Latin.
// Served from the repo (also used by the poster renderer) rather than
// next/font/google, whose Turbopack loader fails on Vercel builds.
const anek = localFont({
  variable: "--font-anek",
  display: "swap",
  src: [
    { path: "../assets/fonts/AnekMalayalam-400.ttf", weight: "400", style: "normal" },
    { path: "../assets/fonts/AnekMalayalam-500.ttf", weight: "500", style: "normal" },
    { path: "../assets/fonts/AnekMalayalam-600.ttf", weight: "600", style: "normal" },
    { path: "../assets/fonts/AnekMalayalam-700.ttf", weight: "700", style: "normal" },
    { path: "../assets/fonts/AnekMalayalam-800.ttf", weight: "800", style: "normal" },
  ],
});

const description = "Volunteer console for Blood Bank Kerala: blood requests, donors and donations across Kerala.";

// Vercel sets this on deployments; share images need an absolute base URL.
const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Blood Bank Kerala",
    template: "%s | Blood Bank Kerala",
  },
  description,
  applicationName: "Blood Bank Kerala",
  openGraph: {
    type: "website",
    siteName: "Blood Bank Kerala",
    title: "Blood Bank Kerala",
    description,
    locale: "en_IN",
  },
  // Internal tool for volunteers: keep it out of search results.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#7c0e20",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anek.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <AuthProvider>
          <LanguageProvider>{children}</LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
