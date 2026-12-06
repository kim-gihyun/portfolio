import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { Nav } from "@/components/chrome/Nav";
import { Footer } from "@/components/chrome/Footer";
import { Preloader } from "@/components/chrome/Preloader";
import { Cursor } from "@/components/chrome/Cursor";
import { WaterRipples } from "@/components/home/WaterRipples";
import { GkBackdrop } from "@/components/chrome/GkBackdrop";
import { Analytics } from "@/components/chrome/Analytics";

const geistSans = Geist({subsets: ["latin"], variable: "--font-sans-geist", display: "swap"});

// Academic serif for headings and body: a real web serif (optical sizing) instead of the OS Times fallback
const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-serif-news",
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono-geist",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://gihyunkim.com"),
  title: {
    default: "Gihyun Kim — Mechanical Engineering, HKU",
    template: "%s — Gihyun Kim",
  },
  description:
    "Gihyun Kim, a mechanical engineering student at the University of Hong Kong. Projects, research and CV.",
  openGraph: {
    title: "Gihyun Kim — Mechanical Engineering, HKU",
    description:
      "Mechanical engineering projects and research at the University of Hong Kong.",
    url: "https://gihyunkim.com",
    siteName: "Gihyun Kim",
    images: [{ url: "/assets/og-card.png", width: 1200, height: 630 }],
    type: "website",
  },
  twitter: { card: "summary_large_image", images: ["/assets/og-card.png"] },
  icons: { icon: "/assets/favicon.svg" },
};

// the site boots dark for everyone, so the browser chrome matches that — not the OS
export const viewport: Viewport = {
  themeColor: "#0a1322",
};

// No-flash theme + js flag, applied before first paint.
const bootScript = `document.documentElement.classList.add('js');`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body suppressHydrationWarning>
        <Preloader />
        <WaterRipples />
        <Cursor />
        <GkBackdrop />
        <SmoothScroll>
          <Nav />
          <main id="main">{children}</main>
          <Footer />
        </SmoothScroll>
        <Analytics />
      </body>
      {/* GoatCounter — privacy-friendly page-view analytics */}
      <Script
        src="https://gc.zgo.at/count.js"
        data-goatcounter="https://ghkim037.goatcounter.com/count"
        strategy="afterInteractive"
      />
    </html>
  );
}
