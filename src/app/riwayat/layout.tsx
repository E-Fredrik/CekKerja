import type { Metadata } from "next";
import { strings } from "@/lib/i18n.ts";

export const metadata: Metadata = { title: strings.id.nav.riwayat };

export default function Layout({ children }: LayoutProps<"/riwayat">) {
  return children;
}
