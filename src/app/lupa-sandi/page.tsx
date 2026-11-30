import type { Metadata } from "next";
import { strings } from "@/lib/i18n.ts";
import { ResetForm } from "@/components/auth/ResetForm.tsx";
import { ResetShell } from "@/components/auth/AuthShell.tsx";

export const metadata: Metadata = { title: strings.id.reset.title };

export default function LupaSandiPage() {
  return (
    <ResetShell>
      <ResetForm />
    </ResetShell>
  );
}
