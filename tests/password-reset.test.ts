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

test("reset requests have their own limit, the same for known and unknown emails", async () => {
  const { noteResetRequest, RESET_SENDS_PER_HOUR } = await import("../src/lib/auth/password-reset.ts");
  const requests = new Map<string, Date[]>();
  const start = new Date("2026-11-30T00:00:00.000Z");
  const at = (minutes: number) => new Date(start.getTime() + minutes * 60_000);
  assert.equal(noteResetRequest("A@example.com", at(0), requests), null);
  assert.deepEqual(noteResetRequest("a@example.com ", at(0.5), requests), { ok: false, retryAfterSeconds: 30 });
  for (let i = 1; i < RESET_SENDS_PER_HOUR; i++) assert.equal(noteResetRequest("a@example.com", at(i * 2), requests), null);
  const blocked = noteResetRequest("a@example.com", at(10), requests);
  assert.equal(blocked?.ok, false);
  assert.equal(noteResetRequest("a@example.com", at(61), requests), null);
});

test("a password over 72 bytes is refused before the reset code is used up", async () => {
  const { admin } = withLookup({ data: null, error: null });
  const sessions = {} as Parameters<typeof completePasswordReset>[2];
  const result = await completePasswordReset(admin, "secret", sessions, { challengeId: "c", code: "123456", newPassword: `Aa1!${"x".repeat(100)}` });
  assert.deepEqual(result, { ok: false, error: "weakPassword" });
});

const codeTable = (rows: Record<string, unknown>[]) => {
  const single = { maybeSingle: async () => ({ data: rows[0] ?? null, error: null }) };
  return {
    from: () => ({
      select: () => ({ eq: () => ({ gte: async () => ({ data: rows, error: null }), neq: () => single }) }),
      update: () => ({ eq: async () => ({ error: null }) }),
    }),
  } as unknown as Admin;
};

test("reset codes do not use up the sign in code limit and cannot be resent as sign in codes", async () => {
  const { RESET_MARK, challengeOwner, releaseEarlierCodes } = await import("../src/lib/auth/challenges.ts");
  const created_at = new Date(Date.now() - 5 * 60_000).toISOString();
  const rows = (code_hash: string) => Array.from({ length: 5 }, () => ({ created_at, code_hash, user_id: "user-1" }));
  assert.equal(await releaseEarlierCodes(codeTable(rows(`${RESET_MARK}ab`)), "user-1"), null);
  assert.ok((await releaseEarlierCodes(codeTable(rows("ab")), "user-1"))! > 0);
  assert.equal(await challengeOwner(codeTable(rows(`${RESET_MARK}ab`)), "c"), null);
  assert.equal(await challengeOwner(codeTable(rows("ab")), "c"), "user-1");
});
