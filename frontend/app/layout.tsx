import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Press_Start_2P } from "next/font/google";
import localFont from "next/font/local";
import { SITE_CONFIG, createPageMetadata, getWebsiteJsonLd } from "@/lib/seo";
import ServiceWorkerRegister from "@/components/pwa/ServiceWorkerRegister";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const pixelFont = Press_Start_2P({
  weight: "400",
  variable: "--font-pixel",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const rogFont = localFont({
  src: "../public/Rogbold-3llGM.otf",
  variable: "--font-rog-local",
  display: "swap",
  preload: true,
  adjustFontFallback: "Arial",
});

export const viewport: Viewport = {
  themeColor: "#050a14",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.url),
  ...createPageMetadata({
    title: SITE_CONFIG.defaultTitle,
    description: SITE_CONFIG.description,
    path: "/",
  }),
  title: {
    default: "HiPeeps Live Map",
    template: "%s | HiPeeps",
  },
  icons: {
    icon: "/JudulMap_black.png",
    apple: "/JudulMap_black.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = getWebsiteJsonLd();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${pixelFont.variable} ${rogFont.variable} h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://cdn.kalceria.id" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://cdn.kalceria.id" />
        <link rel="preload" as="image" href="/logointofadein.webp" media="(min-width: 768px)" fetchPriority="high" />
        <link rel="preload" as="image" href="/hp/logointro_hp.webp" media="(max-width: 767px)" fetchPriority="high" />
      </head>
      <body className="min-h-full flex flex-col bg-[#050a14] text-[#ededed]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
