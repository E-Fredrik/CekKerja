import { NO_STORE, ResetRequest, clientKey, fail, isSmtpMissing, readJson } from "../../../../../lib/auth/account-api.ts";
import { requestPasswordReset } from "../../../../../lib/auth/password-reset.ts";
import { adminSupabase, serverSecret } from "../../../../../lib/db/admin.ts";
import { createRateLimiter } from "../../../../../lib/mail/email-request.ts";

const allowIp = createRateLimiter(10, 10 * 60 * 1000);

export async function POST(req: Request) {
  if (!allowIp(clientKey(req))) return fail("rateLimited", 429);
  const parsed = ResetRequest.safeParse(await readJson(req));
  if (!parsed.success) return fail("invalid", 400);
  const admin = adminSupabase();
  const secret = serverSecret();
  if (!admin || !secret) return fail("notConfigured", 503);
  try {
    const sent = await requestPasswordReset(admin, secret, parsed.data.email, parsed.data.lang);
    if (!sent.ok) return fail("resendWait", 429, { retryAfterSeconds: sent.retryAfterSeconds });
    return Response.json({ challengeId: sent.challengeId }, { headers: NO_STORE });
  } catch (error) {
    if (isSmtpMissing(error)) return fail("mailNotConfigured", 503);
    console.error("password reset: code could not be sent");
    return fail("sendFailed", 502);
  }
}
