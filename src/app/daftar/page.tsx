import { AuthForm } from "@/components/auth/AuthForm.tsx";
import { SignUpShell } from "@/components/auth/AuthShell.tsx";

export default function DaftarPage() {
  return (
    <SignUpShell>
      <AuthForm mode="signup" />
    </SignUpShell>
  );
}
