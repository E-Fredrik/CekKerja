import type { Metadata } from "next";
import { strings } from "@/lib/i18n.ts";
import { PremiumClient } from "@/components/premium/PremiumClient.tsx";

export const metadata: Metadata = { title: strings.id.nav.premium };

export default function PremiumPage() {
  return <PremiumClient />;
}
