import { test } from "node:test";
import assert from "node:assert/strict";
import { accountIdByEmail } from "../src/lib/auth/lookup.ts";
import { completePasswordReset, requestPasswordReset, resetSecret } from "../src/lib/auth/password-reset.ts";
import { isGuestOnlyPath } from "../src/lib/auth/routes.ts";
import { hashCode } from "../src/lib/auth/sign-in-code.ts";
import { resetCodeTemplate, signInCodeTemplate } from "../src/lib/mail/templates.ts";

type Admin = Parameters<typeof accountIdByEmail>[0];

const withLookup = (answer: { data: unknown; error: unknown }) => {
  const asked: unknown[] = [];
  const admin = {
    rpc: async (...args: unknown[]) => (asked.push(args), answer),
    from: () => assert.fail("no code may be stored or checked"),
  } as unknown as Admin;
  return { admin, asked };
};

test("accountIdByEmail asks the database function and fails loudly on errors", async () => {
  const found = withLookup({ data: "user-1", error: null });
  assert.equal(await accountIdByEmail(found.admin, "a@example.com"), "user-1");
  assert.deepEqual(found.asked, [["account_id_by_email", { candidate: "a@example.com" }]]);
  assert.equal(await accountIdByEmail(withLookup({ data: null, error: null }).admin, "b@example.com"), null);
  await assert.rejects(accountIdByEmail(withLookup({ data: null, error: { message: "x" } }).admin, "c@example.com"));
});

test("a reset for an unknown email looks successful but sends and stores nothing", async () => {
  const sent = await requestPasswordReset(withLookup({ data: null, error: null }).admin, "secret", "nobody@example.com", "id");
  assert.equal(sent.ok, true);
  assert.match(sent.ok ? sent.challengeId : "", /^[0-9a-f-]{36}$/);
});

test("a weak new password is refused before the code is used up", async () => {
  const { admin } = withLookup({ data: null, error: null });
  const sessions = {} as Parameters<typeof completePasswordReset>[2];
  const result = await completePasswordReset(admin, "secret", sessions, { challengeId: "c", code: "123456", newPassword: "password" });
  assert.deepEqual(result, { ok: false, error: "weakPassword" });
});

test("a reset code cannot be used to sign in, and the email and page are its own", () => {
  assert.notEqual(hashCode(resetSecret("secret"), "id", "123456"), hashCode("secret", "id", "123456"));
  assert.notEqual(resetCodeTemplate("123456", "id").subject, signInCodeTemplate("123456", "id").subject);
  assert.match(resetCodeTemplate("123456", "en").html, /123456/);
  assert.equal(isGuestOnlyPath("/lupa-sandi"), true);
});
