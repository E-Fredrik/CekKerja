import { test } from "node:test";
import assert from "node:assert/strict";
import { createPendingUser } from "../src/lib/auth/sign-up.ts";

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
  assert.deepEqual(await createPendingUser(admin, input), { ok: true, user: { id: "new-id", email: input.email } });
  assert.deepEqual(calls, ["create confirm=false"]);
});

test("a confirmed email is reported as taken and left unchanged", async () => {
  const { admin, calls } = fakeAdmin({ confirmed: true });
  assert.deepEqual(await createPendingUser(admin, input), { ok: false, error: "emailTaken" });
  assert.deepEqual(calls, ["create confirm=false", "find"]);
});

test("an email that never entered its code can sign up again", async () => {
  const { admin, calls } = fakeAdmin({ confirmed: false });
  assert.deepEqual(await createPendingUser(admin, input), { ok: true, user: { id: "old-id", email: input.email } });
  assert.deepEqual(calls, ["create confirm=false", "find", "update old-id"]);
});

test("other account server errors are passed on", async () => {
  const { admin, calls } = fakeAdmin(null, { code: "weak_password", status: 422 });
  assert.deepEqual(await createPendingUser(admin, input), { ok: false, error: "weakPassword" });
  assert.deepEqual(calls, ["create confirm=false"]);
});
