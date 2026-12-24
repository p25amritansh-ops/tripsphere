import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Anek_Devanagari, Anek_Gujarati, Anek_Gurmukhi, Anek_Kannada, Anek_Latin, Anek_Malayalam, Anek_Odia, Anek_Tamil, Anek_Telugu, Noto_Naskh_Arabic, Noto_Serif_Tibetan } from "next/font/google";
import { Assistant } from "@/components/assistant";
import { Footer, Header } from "@/components/chrome";
import { Providers } from "@/components/providers";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const latin = Anek_Latin({ variable: "--font-anek", subsets: ["latin"], axes: ["wdth"] });
const deva = Anek_Devanagari({ variable: "--font-anek-deva", subsets: ["devanagari"], axes: ["wdth"] });
// Names and welcome lines in local scripts. The browser downloads one only when a page uses it.
const te_ = Anek_Telugu({ variable: "--font-te", subsets: ["telugu"], preload: false });
const ta_ = Anek_Tamil({ variable: "--font-ta", subsets: ["tamil"], preload: false });
const kn_ = Anek_Kannada({ variable: "--font-kn", subsets: ["kannada"], preload: false });
const ml_ = Anek_Malayalam({ variable: "--font-ml", subsets: ["malayalam"], preload: false });
const bn_ = Anek_Bangla({ variable: "--font-bn", subsets: ["bengali"], preload: false });
const gu_ = Anek_Gujarati({ variable: "--font-gu", subsets: ["gujarati"], preload: false });
const pa_ = Anek_Gurmukhi({ variable: "--font-pa", subsets: ["gurmukhi"], preload: false });
const or_ = Anek_Odia({ variable: "--font-or", subsets: ["oriya"], preload: false });
const ur_ = Noto_Naskh_Arabic({ variable: "--font-ur", subsets: ["arabic"], preload: false });
const bo_ = Noto_Serif_Tibetan({ variable: "--font-bo", subsets: ["tibetan"], preload: false });
const scripts = [te_, ta_, kn_, ml_, bn_, gu_, pa_, or_, ur_, bo_];

const site = process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
export const metadata: Metadata = { icons: "/icon.svg",
  metadataBase: new URL(site), title: { default: `${BRAND.name}: ${BRAND.tagline}`, template: `%s | ${BRAND.name}` },
  description: "Plan a trip in India in one place: routes, stays, day-by-day itinerary, map and budget, with every price marked live or estimate.",
};
export const viewport: Viewport = { themeColor: "#0c1736" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${latin.variable} ${deva.variable} ${scripts.map((f) => f.variable).join(" ")}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only z-50 rounded bg-board px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
        <Providers><Header /><main id="main" className="flex-1">{children}</main><Footer /><Assistant /></Providers>
      </body>
    </html>
  );
}
