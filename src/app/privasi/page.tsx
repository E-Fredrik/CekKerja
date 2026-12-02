import type { Metadata } from "next";
import { PrivacyPage } from "@/components/legal/PrivacyPage.tsx";
import { strings } from "@/lib/i18n.ts";

export const metadata: Metadata = { title: strings.id.privacy.title };

export default function PrivasiPage() {
  return <PrivacyPage />;
}
