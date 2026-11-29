import type { Metadata } from "next";
import { strings } from "@/lib/i18n.ts";
import { AuthForm } from "@/components/auth/AuthForm.tsx";
import { SignInShell } from "@/components/auth/AuthShell.tsx";

export const metadata: Metadata = { title: strings.id.nav.masuk };

export default function MasukPage() {
  return (
    <SignInShell>
      <AuthForm mode="login" />
    </SignInShell>
  );
}
