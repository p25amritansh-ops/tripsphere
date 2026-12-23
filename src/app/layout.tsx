import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Anek_Latin } from "next/font/google";
import { Assistant } from "@/components/assistant";
import { Footer, Header } from "@/components/chrome";
import { Providers } from "@/components/providers";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const latin = Anek_Latin({ variable: "--font-anek", subsets: ["latin"], axes: ["wdth"] });
const deva = Anek_Devanagari({ variable: "--font-anek-deva", subsets: ["devanagari"], axes: ["wdth"] });

const site = process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
export const metadata: Metadata = { icons: "/icon.svg",
  metadataBase: new URL(site), title: { default: `${BRAND.name}: ${BRAND.tagline}`, template: `%s | ${BRAND.name}` },
  description: "Plan a trip in India in one place: routes, stays, day-by-day itinerary, map and budget, with every price marked live or estimate.",
};
export const viewport: Viewport = { themeColor: "#0c1736" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${latin.variable} ${deva.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only z-50 rounded bg-board px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
        <Providers><Header /><main id="main" className="flex-1">{children}</main><Footer /><Assistant /></Providers>
      </body>
    </html>
  );
}
