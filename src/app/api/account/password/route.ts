import { NO_STORE, fail, readJson } from "../../../../lib/auth/account-api.ts";
import { confirmOwnPassword } from "../../../../lib/auth/own-account.ts";
import { PasswordChange, newPasswordError } from "../../../../lib/auth/password-change.ts";
import { authServerError } from "../../../../lib/auth/session-user.ts";
import { confirmAndSignIn } from "../../../../lib/auth/sign-up.ts";

export async function POST(req: Request) {
  const parsed = PasswordChange.safeParse(await readJson(req));
  if (!parsed.success) return fail("invalid", 400);
  const { currentPassword, newPassword } = parsed.data;
  if (newPasswordError(currentPassword, newPassword)) return fail("weakPassword", 400);

  const account = await confirmOwnPassword(req, currentPassword);
  if (account instanceof Response) return account;

  const { error } = await account.admin.auth.admin.updateUserById(account.userId, { password: newPassword });
  if (error) return fail(authServerError(error), 400);
  if (!(await confirmAndSignIn(account.admin, account.db, account.userId))) {
    console.error("account password: this device could not be signed in again");
    return Response.json({ ok: true }, { headers: NO_STORE });
  }
  const others = await account.db.auth.signOut({ scope: "others" });
  if (others.error) console.error("account password: other sessions could not be signed out");
  return Response.json({ ok: true }, { headers: NO_STORE });
}
