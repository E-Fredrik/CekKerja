import type { SupabaseClient } from "@supabase/supabase-js";
import { authServerError, type AuthServerError } from "./session-user.ts";
import type { UserStatus } from "./validate.ts";

export type SignUpInput = { email: string; password: string; name: string; status: UserStatus };

export type SignUpResult = { ok: true; user: { id: string; email: string } } | { ok: false; error: AuthServerError };

export async function createPendingUser(admin: SupabaseClient, { email, password, name, status }: SignUpInput): Promise<SignUpResult> {
  const profile = { password, user_metadata: { name, status } };
  const created = await admin.auth.admin.createUser({ email, email_confirm: false, ...profile });
  if (created.data.user?.email) return { ok: true, user: { id: created.data.user.id, email: created.data.user.email } };
  const error = authServerError(created.error);
  if (error !== "emailTaken") return { ok: false, error };

  const { data } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const existing = data.user;
  if (!existing?.email) return { ok: false, error: "unknown" };
  if (existing.email_confirmed_at) return { ok: false, error: "emailTaken" };
  const updated = await admin.auth.admin.updateUserById(existing.id, profile);
  if (updated.error) return { ok: false, error: authServerError(updated.error) };
  return { ok: true, user: { id: existing.id, email: existing.email } };
}
