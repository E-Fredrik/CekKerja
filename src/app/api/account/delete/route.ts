import { NO_STORE, fail, readJson } from "../../../../lib/auth/account-api.ts";
import { confirmOwnPassword } from "../../../../lib/auth/own-account.ts";
import { AccountDelete } from "../../../../lib/auth/password-change.ts";

export async function POST(req: Request) {
  const parsed = AccountDelete.safeParse(await readJson(req));
  if (!parsed.success) return fail("invalid", 400);

  const account = await confirmOwnPassword(req, parsed.data.password);
  if (account instanceof Response) return account;

  const { error } = await account.admin.auth.admin.deleteUser(account.userId);
  if (error) {
    console.error("account delete: the account could not be deleted");
    return fail("unknown", 502);
  }
  await account.db.auth.signOut({ scope: "local" });
  return Response.json({ ok: true }, { headers: NO_STORE });
}
