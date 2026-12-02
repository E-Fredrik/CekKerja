import { NO_STORE, VerifyRequest, clientKey, fail, readJson } from "../../../../lib/auth/account-api.ts";
import { checkSignInCode } from "../../../../lib/auth/challenges.ts";
import { confirmAndSignIn } from "../../../../lib/auth/sign-up.ts";
import { normalizeCode } from "../../../../lib/auth/validate.ts";
import { adminSupabase, serverSecret } from "../../../../lib/db/admin.ts";
import { cookies } from "next/headers";
import { routeSupabase } from "../../../../lib/db/server.ts";
import { SESSION_ONLY_COOKIE } from "../../../../lib/auth/remember.ts";
import { createRateLimiter } from "../../../../lib/mail/email-request.ts";

const allowIp = createRateLimiter(30, 10 * 60 * 1000);

export async function POST(req: Request) {
  if (!allowIp(clientKey(req))) return fail("rateLimited", 429);
  const parsed = VerifyRequest.safeParse(await readJson(req));
  if (!parsed.success) return fail("invalid", 400);
  const code = normalizeCode(parsed.data.code);
  if (!code) return fail("codeInvalid", 400);

  const admin = adminSupabase();
  const secret = serverSecret();
  const sessionOnly = !parsed.data.remember;
  const session = await routeSupabase({ sessionOnly });
  if (!admin || !secret || !session) return fail("notConfigured", 503);

  const result = await checkSignInCode(admin, secret, parsed.data.challengeId, code);
  if (!result.ok) {
    return result.reason === "wrong"
      ? fail("codeWrong", 400, { attemptsLeft: result.attemptsLeft })
      : fail("codeExpired", 410);
  }

  if (!(await confirmAndSignIn(admin, session, result.userId))) return fail("unknown", 500);

  const store = await cookies();
  if (sessionOnly) store.set(SESSION_ONLY_COOKIE, "1", { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  else store.delete(SESSION_ONLY_COOKIE);
  return Response.json({ ok: true }, { headers: NO_STORE });
}
