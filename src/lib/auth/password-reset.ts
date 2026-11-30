import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Lang } from "../i18n.ts";
import { resetCodeTemplate } from "../mail/templates.ts";
import { checkSignInCode, sendSignInCode, type SendResult } from "./challenges.ts";
import { accountIdByEmail } from "./lookup.ts";
import { newPasswordError } from "./password-change.ts";
import type { AuthServerError } from "./session-user.ts";
import { canSendCode } from "./sign-in-code.ts";

export const resetSecret = (secret: string) => `${secret}:password-reset`;

export const RESET_SENDS_PER_HOUR = 3;
const HOUR_MS = 60 * 60 * 1000;
const MAX_TRACKED_EMAILS = 5000;
const resetRequests = new Map<string, Date[]>();

export function noteResetRequest(email: string, now: Date, requests = resetRequests): SendResult | null {
  const key = email.trim().toLowerCase();
  const recent = (requests.get(key) ?? []).filter((sent) => now.getTime() - sent.getTime() < HOUR_MS);
  const decision = canSendCode(recent, now, RESET_SENDS_PER_HOUR);
  requests.delete(key);
  if (decision.allowed) recent.push(now);
  if (recent.length > 0) requests.set(key, recent);
  if (requests.size > MAX_TRACKED_EMAILS) requests.delete(requests.keys().next().value as string);
  return decision.allowed ? null : { ok: false, retryAfterSeconds: decision.retryAfterSeconds };
}

export async function requestPasswordReset(admin: SupabaseClient, secret: string, email: string, lang: Lang, now = new Date()): Promise<SendResult> {
  const throttled = noteResetRequest(email, now);
  if (throttled) return throttled;
  const id = await accountIdByEmail(admin, email);
  if (!id) return { ok: true, challengeId: randomUUID() };
  return sendSignInCode(admin, resetSecret(secret), { id, email }, lang, resetCodeTemplate, "reset");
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
