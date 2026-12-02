import assert from "node:assert/strict";
import test from "node:test";
import { VerifyRequest } from "../src/lib/auth/account-api.ts";
import { SESSION_ONLY_COOKIE, isSessionOnly, parseCookieHeader, serializeCookie, withLifetime } from "../src/lib/auth/remember.ts";
import { strings } from "../src/lib/i18n.ts";
import { pageTitle } from "../src/lib/page-title.ts";
import { PUBLIC_PATHS } from "../src/lib/site.ts";

const LONG = 400 * 24 * 60 * 60;

test("a session-only login drops the cookie lifetime and a remembered one keeps it", () => {
  const options = { path: "/", sameSite: "lax" as const, maxAge: LONG, httpOnly: false };
  assert.deepEqual(withLifetime(options, true), { path: "/", sameSite: "lax", httpOnly: false });
  assert.deepEqual(withLifetime(options, false), options);
});

test("removing a cookie still works for a session-only login", () => {
  assert.equal(withLifetime({ maxAge: 0 }, true).maxAge, 0);
  const expired = withLifetime({ expires: new Date(0) }, true);
  assert.equal(expired.expires?.getTime(), 0);
});

test("the session-only flag is read from a cookie header", () => {
  assert.equal(isSessionOnly(`a=b; ${SESSION_ONLY_COOKIE}=1; c=d`), true);
  assert.equal(isSessionOnly("a=b; c=d"), false);
  assert.equal(isSessionOnly(`${SESSION_ONLY_COOKIE}=0`), false);
  assert.equal(isSessionOnly(null), false);
});

test("cookies are written and read back with their values intact", () => {
  assert.equal(serializeCookie("sb-x-auth-token", "base64-a b/c=", { path: "/", sameSite: "lax", maxAge: 5 }), "sb-x-auth-token=base64-a%20b%2Fc%3D; Path=/; Max-Age=5; SameSite=Lax");
  assert.equal(serializeCookie("a", "b", { secure: true }), "a=b; Path=/; Secure");
  assert.equal(serializeCookie("a", "b", {}), "a=b; Path=/");
  assert.deepEqual(parseCookieHeader("a=1; sb-x=base64-a%20b%2Fc%3D; broken"), [
    { name: "a", value: "1" },
    { name: "sb-x", value: "base64-a b/c=" },
  ]);
});

test("the sign in code request remembers the login unless told otherwise", () => {
  const challengeId = "f572d8e1-7c1a-4e35-90f8-d4716ac8144e";
  assert.equal(VerifyRequest.parse({ challengeId, code: "123456" }).remember, true);
  assert.equal(VerifyRequest.parse({ challengeId, code: "123456", remember: false }).remember, false);
  assert.equal(VerifyRequest.safeParse({ challengeId, code: "123456", remember: "no" }).success, false);
});

test("the privacy page and the cookie notice exist in both languages", () => {
  assert.ok(PUBLIC_PATHS.includes("/privasi"));
  for (const lang of ["id", "en"] as const) {
    const t = strings[lang];
    assert.notEqual(pageTitle("/privasi", lang), t.nav.brand);
    assert.ok(t.privacy.title.length > 3 && t.privacy.sections.length >= 5);
    assert.ok(t.cookieNotice.text.length > 20 && t.cookieNotice.link.length > 3 && t.cookieNotice.ok.length > 1);
    assert.ok(t.auth.rememberMe.length > 5);
  }
  assert.notEqual(strings.id.cookieNotice.text, strings.en.cookieNotice.text);
});
