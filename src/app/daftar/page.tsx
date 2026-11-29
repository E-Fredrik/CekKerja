import { AuthForm } from "@/components/auth/AuthForm.tsx";
import { AuthShell } from "@/components/auth/AuthShell.tsx";

export default function DaftarPage() {
  return (
    <AuthShell>
      <AuthForm mode="signup" />
    </AuthShell>
  );
}
