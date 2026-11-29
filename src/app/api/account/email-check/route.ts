import { EmailCheckRequest, NO_STORE, clientKey, fail, readJson } from "../../../../lib/auth/account-api.ts";
import { accountIdByEmail } from "../../../../lib/auth/lookup.ts";
import { adminSupabase } from "../../../../lib/db/admin.ts";
import { createRateLimiter } from "../../../../lib/mail/email-request.ts";

const allowIp = createRateLimiter(30, 10 * 60 * 1000);

export async function POST(req: Request) {
  if (!allowIp(clientKey(req))) return fail("rateLimited", 429);
  const parsed = EmailCheckRequest.safeParse(await readJson(req));
  if (!parsed.success) return fail("invalid", 400);
  const admin = adminSupabase();
  if (!admin) return fail("notConfigured", 503);
  try {
    return Response.json({ taken: Boolean(await accountIdByEmail(admin, parsed.data.email)) }, { headers: NO_STORE });
  } catch {
    console.error("account email check: lookup failed");
    return fail("unknown", 502);
  }
}
