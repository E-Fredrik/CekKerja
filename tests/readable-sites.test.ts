import assert from "node:assert/strict";
import test from "node:test";
import { NEVER_READ, READABLE, TESTED_ON, UNREADABLE } from "../src/lib/scraper/readable-sites.ts";
import { guardSite } from "../src/lib/scraper/site-rules.ts";
import { checkUrl } from "../src/lib/scraper/url-guard.ts";
import { strings } from "../src/lib/i18n.ts";

test("every site the notice says is never read is refused by the scraper rules", () => {
  for (const { label, url } of NEVER_READ) {
    assert.throws(() => guardSite(checkUrl(url)), { code: "site_not_allowed" }, label);
  }
});

test("the notice does not list a site as readable and as never read", () => {
  const never = new Set(NEVER_READ.map((site) => site.label.toLowerCase()));
  for (const name of [...READABLE, ...UNREADABLE.map((site) => site.name)]) assert.equal(never.has(name.toLowerCase()), false, name);
});

test("the notice is written in both languages with the test date", () => {
  assert.match(TESTED_ON, /^\d{4}-\d{2}-\d{2}$/);
  for (const lang of ["id", "en"] as const) {
    const n = strings[lang].readableSites;
    for (const text of [n.title, n.lead, n.readable, n.readableNote, n.partly, n.unreadable, n.never, n.neverNote, n.files, n.filesNote, n.fallback, n.tested]) assert.ok(text.length > 3, `${lang}: ${text}`);
    assert.ok(n.jobstreet.length > 20);
    for (const reason of Object.values(n.reasons)) assert.ok(reason.length > 5);
  }
  assert.notEqual(strings.id.readableSites.lead, strings.en.readableSites.lead);
  for (const site of UNREADABLE) assert.ok(site.reason in strings.id.readableSites.reasons, site.name);
});
