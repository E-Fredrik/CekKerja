import { test } from "node:test";
import assert from "node:assert/strict";
import { confirmAndSignIn, createPendingUser } from "../src/lib/auth/sign-up.ts";

const free = async () => null;

const input = { email: "rina@example.com", password: "Kopi-Hujan-2026!", name: "Rina", status: "graduate" as const };

function fakeAdmin(existing: { confirmed: boolean } | null, createError: { code: string; status: number } | null = null) {
  const calls: string[] = [];
  const failure = createError ?? (existing ? { code: "email_exists", status: 422 } : null);
  const admin = {
    auth: {
      admin: {
        createUser: async (values: { email_confirm: boolean }) => {
          calls.push(`create confirm=${values.email_confirm}`);
          return failure ? { data: { user: null }, error: failure } : { data: { user: { id: "new-id", email: input.email } }, error: null };
        },
        generateLink: async () => {
          calls.push("find");
          return { data: { user: { id: "old-id", email: input.email, email_confirmed_at: existing?.confirmed ? "2026-11-29T00:00:00Z" : undefined } }, error: null };
        },
        updateUserById: async (id: string) => {
          calls.push(`update ${id}`);
          return { data: {}, error: null };
        },
      },
    },
  } as unknown as Parameters<typeof createPendingUser>[0];
  return { admin, calls };
}

test("a new email creates an unconfirmed account without any Supabase mail", async () => {
  const { admin, calls } = fakeAdmin(null);
  assert.deepEqual(await createPendingUser(admin, input, free), { ok: true, user: { id: "new-id", email: input.email } });
  assert.deepEqual(calls, ["create confirm=false"]);
});

test("a confirmed email is reported as taken and left unchanged", async () => {
  const { admin, calls } = fakeAdmin({ confirmed: true });
  assert.deepEqual(await createPendingUser(admin, input, free), { ok: false, error: "emailTaken" });
  assert.deepEqual(calls, ["create confirm=false", "find"]);
});

test("an email that never entered its code can sign up again", async () => {
  const { admin, calls } = fakeAdmin({ confirmed: false });
  assert.deepEqual(await createPendingUser(admin, input, free), { ok: true, user: { id: "old-id", email: input.email } });
  assert.deepEqual(calls, ["create confirm=false", "find", "update old-id"]);
});

test("other account server errors are passed on", async () => {
  const { admin, calls } = fakeAdmin(null, { code: "weak_password", status: 422 });
  assert.deepEqual(await createPendingUser(admin, input, free), { ok: false, error: "weakPassword" });
  assert.deepEqual(calls, ["create confirm=false"]);
});

test("a repeat sign up cannot change the password while the earlier code cannot be replaced", async () => {
  const { admin, calls } = fakeAdmin({ confirmed: false });
  assert.deepEqual(await createPendingUser(admin, input, async () => 42), { ok: false, error: "resendWait", retryAfterSeconds: 42 });
  assert.deepEqual(calls, ["create confirm=false", "find"]);
});

test("earlier codes are revoked before a repeat sign up changes the password", async () => {
  const { admin, calls } = fakeAdmin({ confirmed: false });
  await createPendingUser(admin, input, async (id) => {
    calls.push(`release ${id}`);
    return null;
  });
  assert.deepEqual(calls, ["create confirm=false", "find", "release old-id", "update old-id"]);
});

function fakeSignIn(confirmed: boolean) {
  const account = { confirmed, password: "kept" as string | null };
  const admin = {
    auth: {
      admin: {
        getUserById: async () => ({ data: { user: { id: "id", email: input.email, email_confirmed_at: account.confirmed ? "2026-11-29T00:00:00Z" : undefined } }, error: null }),
        updateUserById: async (_id: string, values: { email_confirm?: boolean }) => {
          if (values.email_confirm) account.confirmed = true;
          return { data: {}, error: null };
        },
        generateLink: async () => ({ data: { properties: { hashed_token: "token" } }, error: null }),
      },
    },
  } as unknown as Parameters<typeof confirmAndSignIn>[0];
  const session = {
    auth: {
      verifyOtp: async () => {
        if (!account.confirmed) account.password = null;
        account.confirmed = true;
        return { error: null };
      },
    },
  } as unknown as Parameters<typeof confirmAndSignIn>[1];
  return { admin, session, account };
}

test("confirming a new account keeps its password", async () => {
  const { admin, session, account } = fakeSignIn(false);
  assert.equal(await confirmAndSignIn(admin, session, "id"), true);
  assert.deepEqual(account, { confirmed: true, password: "kept" });
});
