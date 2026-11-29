import type { Metadata } from "next";
import { strings } from "@/lib/i18n.ts";
import { AuthForm } from "@/components/auth/AuthForm.tsx";
import { SignUpShell } from "@/components/auth/AuthShell.tsx";

export const metadata: Metadata = { title: strings.id.nav.daftar };

export default function DaftarPage() {
  return (
    <SignUpShell>
      <AuthForm mode="signup" />
    </SignUpShell>
  );
}
