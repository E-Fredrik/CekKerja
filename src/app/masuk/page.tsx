import { AuthForm } from "@/components/auth/AuthForm.tsx";
import { SignInShell } from "@/components/auth/AuthShell.tsx";

export default function MasukPage() {
  return (
    <SignInShell>
      <AuthForm mode="login" />
    </SignInShell>
  );
}
