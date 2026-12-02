import type { Metadata } from "next";
import { Dela_Gothic_One, Overpass } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "@/components/auth/session.tsx";
import { LangProvider } from "@/components/ui/lang.tsx";
import { NavBar } from "@/components/ui/NavBar.tsx";
import Footer from "@/components/ui/Footer.tsx";
import { CookieNotice } from "@/components/ui/CookieNotice.tsx";
import { TargetCursor } from "@/components/ui/TargetCursor.tsx";
import { SITE_URL } from "@/lib/site.ts";
import { strings } from "@/lib/i18n.ts";

const overpass = Overpass({
  variable: "--font-ui",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const dela = Dela_Gothic_One({
  variable: "--font-title",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: strings.id.nav.brand, template: `%s · ${strings.id.nav.brand}` },
  description:
    "Cek lowongan, kontrak kerja, dan persiapan interview untuk mahasiswa dan fresh graduate.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${overpass.variable} ${dela.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-ground text-ink">
        <LangProvider>
          <SessionProvider>
            <NavBar />
            <main className="flex-1">{children}</main>
            <Footer />
            <TargetCursor />
            <CookieNotice />
          </SessionProvider>
        </LangProvider>
      </body>
    </html>
  );
}
