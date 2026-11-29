import type { SupabaseClient } from "@supabase/supabase-js";
import { signedInUserId } from "../cv/store.ts";
import { adminSupabase, passwordCheckSupabase } from "../db/admin.ts";
import { routeSupabase } from "../db/server.ts";
import { createRateLimiter } from "../mail/email-request.ts";
import { clientKey, fail } from "./account-api.ts";

const allowIp = createRateLimiter(10, 10 * 60 * 1000);
const allowUser = createRateLimiter(5, 10 * 60 * 1000);

export type OwnAccount = { db: SupabaseClient; admin: SupabaseClient; userId: string };

export async function confirmOwnPassword(req: Request, password: string): Promise<OwnAccount | Response> {
  if (!allowIp(clientKey(req))) return fail("rateLimited", 429);
  const db = await routeSupabase();
  const admin = adminSupabase();
  const checker = passwordCheckSupabase();
  if (!db || !admin || !checker) return fail("notConfigured", 503);
  const userId = await signedInUserId(db).catch(() => null);
  if (!userId) return fail("signInNeeded", 401);
  if (!allowUser(userId)) return fail("rateLimited", 429);
  const { data } = await db.auth.getUser();
  const email = data.user?.id === userId ? data.user.email : undefined;
  if (!email) return fail("signInNeeded", 401);
  const check = await checker.auth.signInWithPassword({ email, password });
  if (check.data.session) await checker.auth.signOut({ scope: "local" });
  if (check.error) {
    if (check.error.status === 429) return fail("rateLimited", 429);
    return check.error.code === "invalid_credentials" ? fail("wrongPassword", 400) : fail("unknown", 502);
  }
  return { db, admin, userId };
}
