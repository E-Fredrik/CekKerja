import { test } from "node:test";
import assert from "node:assert/strict";
import { newPasswordError, AccountDelete, PasswordChange } from "../src/lib/auth/password-change.ts";
import { userFromAuth } from "../src/lib/auth/session-user.ts";
import { EMPTY_ABOUT, aboutText, fromDraft, readAbout, toDraft } from "../src/lib/profile/about.ts";

const draft = toDraft(EMPTY_ABOUT);

test("fromDraft splits lists, drops duplicates and accepts web links only", () => {
  const ok = fromDraft({ ...draft, interests: " design, data ,design,\n", targetRoles: "Staf Admin", links: "https://a.example/x\nhttp://b.example" });
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.about.interests, ["design", "data"]);
  assert.deepEqual(ok.about.links, ["https://a.example/x", "http://b.example"]);
  for (const links of ["javascript:alert(1)", "data:text/html,x", "linkedin.com/in/x", Array(4).fill("https://a.example").join(" ")]) {
    assert.deepEqual(fromDraft({ ...draft, links }).errors, ["links"], links);
  }
});

test("fromDraft reports lists that are too long", () => {
  const many = Array.from({ length: 11 }, (_, i) => `i${i}`).join(",");
  assert.deepEqual(fromDraft({ ...draft, interests: many, targetRoles: "r".repeat(61) }).errors, ["interests", "targetRoles"]);
});

test("readAbout survives bad saved data", () => {
  for (const bad of [null, undefined, "x", 5, []]) assert.deepEqual(readAbout(bad), EMPTY_ABOUT);
  const read = readAbout({ bio: "b".repeat(301), interests: ["ok", 3, "", "x".repeat(41)], links: ["javascript:1", "https://ok.example"], extra: 1 });
  assert.deepEqual(read, { ...EMPTY_ABOUT, interests: ["ok"], links: ["https://ok.example"] });
});

test("the session user carries a filled profile and aboutText leaves out links and city", () => {
  const about = { ...EMPTY_ABOUT, city: "Surabaya", interests: ["data"], links: ["https://a.example"] };
  assert.deepEqual(userFromAuth({ email: "a@example.com", user_metadata: { about } })?.about, about);
  assert.equal(aboutText(about), "Interests: data");
});

test("a new password must be long, strong and different, and deletion needs a confirmation", () => {
  assert.equal(newPasswordError("old", ""), "passwordRequired");
  assert.equal(newPasswordError("old", "Ab1!"), "passwordShort");
  assert.equal(newPasswordError("old", "password"), "passwordWeak");
  assert.equal(newPasswordError("Kopi-Hujan-2026!", "Kopi-Hujan-2026!"), "passwordSame");
  assert.equal(newPasswordError("old", "Kopi-Hujan-2026!"), null);
  assert.equal(PasswordChange.safeParse({ currentPassword: "a" }).success, false);
  assert.equal(AccountDelete.safeParse({ password: "a" }).success, false);
  assert.equal(AccountDelete.safeParse({ password: "a", confirm: true }).success, true);
});
