import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Lang } from "../i18n.ts";
import { resetCodeTemplate } from "../mail/templates.ts";
import { checkSignInCode, sendSignInCode, type SendResult } from "./challenges.ts";
import { accountIdByEmail } from "./lookup.ts";
import { newPasswordError } from "./password-change.ts";
import type { AuthServerError } from "./session-user.ts";

export const resetSecret = (secret: string) => `${secret}:password-reset`;

export async function requestPasswordReset(admin: SupabaseClient, secret: string, email: string, lang: Lang): Promise<SendResult> {
  const id = await accountIdByEmail(admin, email);
  if (!id) return { ok: true, challengeId: randomUUID() };
  return sendSignInCode(admin, resetSecret(secret), { id, email }, lang, resetCodeTemplate);
}

export type ResetResult = { ok: true } | { ok: false; error: AuthServerError; attemptsLeft?: number };

type ResetInput = { challengeId: string; code: string; newPassword: string };

export async function completePasswordReset(
  admin: SupabaseClient,
  secret: string,
  sessions: SupabaseClient,
  { challengeId, code, newPassword }: ResetInput,
): Promise<ResetResult> {
  if (newPasswordError("", newPassword)) return { ok: false, error: "weakPassword" };
  const checked = await checkSignInCode(admin, resetSecret(secret), challengeId, code);
  if (!checked.ok) {
    return checked.reason === "wrong" ? { ok: false, error: "codeWrong", attemptsLeft: checked.attemptsLeft } : { ok: false, error: "codeExpired" };
  }
  const updated = await admin.auth.admin.updateUserById(checked.userId, { password: newPassword });
  const email = updated.data.user?.email;
  if (updated.error || !email) return { ok: false, error: "unknown" };
  const signedIn = await sessions.auth.signInWithPassword({ email, password: newPassword });
  if (signedIn.data.session) await sessions.auth.signOut({ scope: "global" });
  else console.error("password reset: other sessions could not be signed out");
  return { ok: true };
}
