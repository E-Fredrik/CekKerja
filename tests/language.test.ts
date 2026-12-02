import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { checkAdRoute } from "../src/app/api/check-ad/handler.ts";
import { strings } from "../src/lib/i18n.ts";
import { pageTitle } from "../src/lib/page-title.ts";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

const files = sourceFiles(new URL("../src", import.meta.url).pathname);

test("page titles follow the chosen language", () => {
  assert.equal(pageTitle("/kontrak", "id"), "Cek Kontrak · Cek Kerja");
  assert.equal(pageTitle("/kontrak", "en"), `${strings.en.nav.kontrak} · Cek Kerja`);
  assert.equal(pageTitle("/lupa-sandi", "en"), `${strings.en.reset.title} · Cek Kerja`);
  assert.equal(pageTitle("/kontrak/", "en"), pageTitle("/kontrak", "en"));
  assert.equal(pageTitle("/", "en"), "Cek Kerja");
  assert.equal(pageTitle("/somewhere-else", "id"), "Cek Kerja");
  for (const path of ["/lowongan", "/interview", "/riwayat", "/profil", "/masuk", "/daftar", "/premium"]) {
    assert.notEqual(pageTitle(path, "id"), "Cek Kerja", path);
    assert.notEqual(pageTitle(path, "en"), "Cek Kerja", path);
  }
});

test("both languages name the main navigation and a malformed request", () => {
  for (const lang of ["id", "en"] as const) {
    assert.ok(strings[lang].nav.mainLabel.length > 3);
    assert.ok(strings[lang].check.errors.badRequest.length > 10);
  }
  assert.notEqual(strings.id.nav.mainLabel, strings.en.nav.mainLabel);
  assert.notEqual(strings.id.check.errors.badRequest, strings.en.check.errors.badRequest);
});

test("a malformed request is answered with a code the page can translate", async () => {
  const response = await checkAdRoute(new Request("http://localhost/api/check-ad", { method: "POST", headers: { "content-type": "application/json" }, body: "not json" }), false);
  assert.equal(response.status, 400);
  assert.equal(((await response.json()) as { code?: string }).code, "badRequest");
});

test("no text for readers is written outside the language file", () => {
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const literal = source.match(/(?:aria-label|alt|title)="[A-Za-z][^"]*"/);
    assert.equal(literal, null, `${file}: ${literal?.[0]}`);
    const bare = source.match(/new BadRequest\("[^"]*"\)/);
    assert.equal(bare, null, `${file}: ${bare?.[0]}`);
  }
});
