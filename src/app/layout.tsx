import type { Metadata, Viewport } from "next";
import { Archivo, DM_Sans, IBM_Plex_Mono } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { CartProvider } from "@/components/cart-provider";
import { CartDrawer } from "@/components/cart-drawer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Iroko Supply Co. — Tools and building supplies, delivered across Nigeria",
    template: "%s · Iroko Supply Co.",
  },
  description:
    "Shop power tools, hand tools, plumbing, electrical, safety gear and paint from Akure. Every order gets a live Travella delivery quote and package tracking.",
  applicationName: "Iroko Supply Co.",
  other: {
    "site-kind": "product",
    "page-type": "product",
  },
  openGraph: {
    type: "website",
    siteName: "Iroko Supply Co.",
    title: "Iroko Supply Co. — Tools and building supplies, delivered across Nigeria",
    description:
      "Tools and site supplies dispatched from Akure, with live delivery quotes across all 36 states and the FCT booked through Travella.",
    locale: "en_NG",
  },
  twitter: {
    card: "summary_large_image",
    title: "Iroko Supply Co. — Tools and building supplies, delivered across Nigeria",
    description:
      "Shop tools and site supplies with live Travella delivery quotes at checkout.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#171813",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-NG" className={`${archivo.variable} ${dmSans.variable} ${plexMono.variable}`}>
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">
        <CartProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-[7px] focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-cream focus:no-underline"
          >
            Skip to content
          </a>
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
