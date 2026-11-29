import { NO_STORE, ResetConfirm, clientKey, fail, readJson } from "../../../../../lib/auth/account-api.ts";
import { completePasswordReset } from "../../../../../lib/auth/password-reset.ts";
import { normalizeCode } from "../../../../../lib/auth/validate.ts";
import { adminSupabase, passwordCheckSupabase, serverSecret } from "../../../../../lib/db/admin.ts";
import { createRateLimiter } from "../../../../../lib/mail/email-request.ts";

const allowIp = createRateLimiter(30, 10 * 60 * 1000);

export async function POST(req: Request) {
  if (!allowIp(clientKey(req))) return fail("rateLimited", 429);
  const parsed = ResetConfirm.safeParse(await readJson(req));
  if (!parsed.success) return fail("invalid", 400);
  const code = normalizeCode(parsed.data.code);
  if (!code) return fail("invalid", 400);
  const admin = adminSupabase();
  const secret = serverSecret();
  const sessions = passwordCheckSupabase();
  if (!admin || !secret || !sessions) return fail("notConfigured", 503);
  try {
    const result = await completePasswordReset(admin, secret, sessions, { ...parsed.data, code });
    if (!result.ok) return fail(result.error, result.error === "codeExpired" ? 410 : 400, { attemptsLeft: result.attemptsLeft });
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch {
    console.error("password reset: the password could not be changed");
    return fail("unknown", 502);
  }
}
