import { NO_STORE, SignInRequest, clientKey, fail, isSmtpMissing, readJson } from "../../../../lib/auth/account-api.ts";
import { sendSignInCode } from "../../../../lib/auth/challenges.ts";
import { authServerError } from "../../../../lib/auth/session-user.ts";
import { createPendingUser, type SignUpResult } from "../../../../lib/auth/sign-up.ts";
import { validateAuth } from "../../../../lib/auth/validate.ts";
import { adminSupabase, passwordCheckSupabase, serverSecret } from "../../../../lib/db/admin.ts";
import { createRateLimiter } from "../../../../lib/mail/email-request.ts";

const allowIp = createRateLimiter(10, 10 * 60 * 1000);

export async function POST(req: Request) {
  if (!allowIp(clientKey(req))) return fail("rateLimited", 429);
  const parsed = SignInRequest.safeParse(await readJson(req));
  if (!parsed.success) return fail("invalid", 400);
  const body = parsed.data;

  const input =
    body.mode === "signup"
      ? { email: body.email, password: body.password, confirmPassword: body.password, name: body.name, status: body.status, consent: true }
      : { email: body.email, password: body.password, confirmPassword: "", name: "", status: "" as const, consent: false };
  if (Object.keys(validateAuth(body.mode, input)).length > 0) return fail("invalid", 400);

  const admin = adminSupabase();
  const secret = serverSecret();
  const checker = passwordCheckSupabase();
  if (!admin || !secret || !checker) return fail("notConfigured", 503);

  const email = body.email.trim();
  let account: SignUpResult;
  if (body.mode === "signup") {
    account = await createPendingUser(admin, { email, password: body.password, name: body.name, status: body.status }).catch(
      (): SignUpResult => ({ ok: false, error: "unknown" }),
    );
  } else {
    const { data, error } = await checker.auth.signInWithPassword({ email, password: body.password });
    if (data.session) await checker.auth.signOut({ scope: "local" });
    account =
      !error && data.user?.email
        ? { ok: true, user: { id: data.user.id, email: data.user.email } }
        : { ok: false, error: error ? authServerError(error) : "unknown" };
  }
  if (!account.ok) {
    const { error, retryAfterSeconds } = account;
    return fail(error, error === "rateLimited" || error === "resendWait" ? 429 : 400, { retryAfterSeconds });
  }

  try {
    const sent = await sendSignInCode(admin, secret, account.user, body.lang);
    if (!sent.ok) return fail("resendWait", 429, { retryAfterSeconds: sent.retryAfterSeconds });
    return Response.json({ challengeId: sent.challengeId }, { headers: NO_STORE });
  } catch (sendError) {
    if (isSmtpMissing(sendError)) return fail("mailNotConfigured", 503);
    console.error("account sign-in: code could not be sent");
    return fail("sendFailed", 502);
  }
}
