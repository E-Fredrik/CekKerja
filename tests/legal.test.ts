import { test } from "node:test";
import assert from "node:assert/strict";
import { RULES, ruleById, rulesFor } from "../src/lib/legal/rules.ts";
import { checkDuration, checkWage } from "../src/lib/legal/checks.ts";
import { amountsIn, statesMonthlyPay } from "../src/lib/legal/pay.ts";
import { minimumWageFor } from "../src/lib/legal/wages.ts";
import ump from "../data/wages/ump-2026.json" with { type: "json" };

test("every rule has a unique id, a scope, a source and both languages", () => {
  assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length);
  for (const r of RULES) {
    assert.ok(r.scope.length > 0, r.id);
    assert.ok(r.source.trim(), r.id);
    assert.ok(r.summary.id.trim() && r.summary.en.trim(), r.id);
    assert.ok(!/[—–]/.test(r.summary.id + r.summary.en), `${r.id} uses a dash`);
  }
});

test("ruleById finds a rule and returns undefined for unknown ids", () => {
  assert.equal(ruleById("pkwt-probation")?.source, "UU 27/2026 Pasal 86");
  assert.equal(ruleById("other"), undefined);
});

test("rulesFor keeps only the rules for that scope", () => {
  const ad = rulesFor("ad").map((r) => r.id);
  assert.ok(ad.includes("age-limit"));
  assert.ok(!ad.includes("pkwt-probation"));
  assert.ok(rulesFor("contract").every((r) => r.scope.includes("contract")));
});

test("checkWage flags a wage below the minimum, and keeps one at or above a provincial minimum yellow", () => {
  assert.deepEqual(checkWage(3_000_000, 3_500_000), { ruleId: "minimum-wage", verdict: "red", found: 3_000_000, limit: 3_500_000 });
  assert.equal(checkWage(3_500_000, 3_500_000)?.verdict, "yellow");
  assert.equal(checkWage(4_000_000, 3_500_000, "UMP Bali 2026")?.basis, "UMP Bali 2026");
  assert.equal(checkWage(3_500_000, 3_500_000, undefined, true)?.verdict, "green");
  assert.equal(checkWage(3_000_000, 3_500_000, undefined, true)?.verdict, "red");
});

test("checkWage skips unknown or invalid numbers and treats a stated zero wage as below the minimum", () => {
  assert.equal(checkWage(null, 3_500_000), null);
  assert.equal(checkWage(3_000_000, null), null);
  assert.equal(checkWage(Number.NaN, 3_500_000), null);
  assert.equal(checkWage(-1, 3_500_000), null);
  assert.equal(checkWage(0, 3_500_000)?.verdict, "red");
});

test("checkDuration allows internships up to 6 months", () => {
  assert.equal(checkDuration("magang", 6)?.verdict, "green");
  assert.deepEqual(checkDuration("magang", 7), { ruleId: "internship-length", verdict: "red", found: 7, limit: 6 });
});

test("checkDuration allows one PKWT term of up to 2 years", () => {
  assert.equal(checkDuration("PKWT", 24)?.verdict, "green");
  assert.equal(checkDuration("PKWT", 25)?.verdict, "red");
});

test("checkDuration skips permanent, unknown and missing durations", () => {
  assert.equal(checkDuration("PKWTT", 120), null);
  assert.equal(checkDuration("unknown", 120), null);
  assert.equal(checkDuration("magang", null), null);
  assert.equal(checkDuration("magang", Number.POSITIVE_INFINITY), null);
});

test("every number check points to a rule in the list", () => {
  for (const f of [checkWage(1, 2), checkDuration("magang", 1), checkDuration("PKWT", 1)]) {
    assert.ok(f && ruleById(f.ruleId), f?.ruleId);
  }
});

test("minimumWageFor finds a province by its common names and skips unknown ones", () => {
  assert.deepEqual(minimumWageFor("DKI Jakarta"), {
    amount: 5_729_876,
    place: "DKI Jakarta",
    label: "UMP DKI Jakarta 2026",
    url: minimumWageFor("Jakarta")?.url,
  });
  assert.equal(minimumWageFor("Provinsi Jawa Timur")?.amount, 2_446_880);
  assert.equal(minimumWageFor("jatim")?.place, "Jawa Timur");
  assert.equal(minimumWageFor("Sumatra Utara")?.place, "Sumatera Utara");
  assert.equal(minimumWageFor("Kep. Bangka Belitung")?.place, "Kepulauan Bangka Belitung");
  assert.equal(minimumWageFor("Daerah Istimewa Yogyakarta")?.place, "DI Yogyakarta");
  assert.equal(minimumWageFor("Sumatera Barat")?.amount, 3_182_955);
  assert.equal(minimumWageFor("Daerah Khusus Jakarta")?.place, "DKI Jakarta");
  assert.equal(minimumWageFor("Jogja")?.place, "DI Yogyakarta");
  assert.equal(minimumWageFor("West Java")?.place, "Jawa Barat");
  assert.equal(minimumWageFor("East Nusa Tenggara Province")?.place, "Nusa Tenggara Timur");
  assert.equal(minimumWageFor("Southwest Papua")?.place, "Papua Barat Daya");
  assert.equal(minimumWageFor("Atlantis"), null);
  assert.equal(minimumWageFor(null), null);
  assert.equal(minimumWageFor(""), null);
});

test("the 2026 UMP list has all 38 provinces with plausible amounts", () => {
  assert.equal(Object.keys(ump.provinces).length, 38);
  assert.ok(Object.values(ump.provinces).every((n) => n > 2_000_000 && n < 7_000_000));
  const keys = ["Aceh", "Bali", "Papua Barat Daya", "Jawa Barat"];
  for (const k of keys) assert.ok(minimumWageFor(k), k);
  assert.equal(minimumWageFor("Jawa Barat")?.amount, 2_317_601);
});

test("amountsIn reads Indonesian and English pay figures", () => {
  assert.deepEqual(amountsIn("Gaji Rp4.500.000,- per bulan"), [4_500_000]);
  assert.deepEqual(amountsIn("Salary IDR 5,000,000"), [5_000_000]);
  assert.deepEqual(amountsIn("gaji 4,5 juta"), [4_500_000]);
  assert.deepEqual(amountsIn("gaji 1,5 - 2 juta"), [1_500_000, 2_000_000]);
  assert.deepEqual(amountsIn("Rp 500 ribu s/d Rp 750rb"), [500_000, 750_000]);
  assert.deepEqual(amountsIn("3500000"), [3_500_000]);
});

test("statesMonthlyPay accepts only a monthly basic pay that the ad really states", () => {
  const states = (monthly: number, quote: string, ad = quote) => statesMonthlyPay(monthly, quote, ad);
  assert.ok(states(500_000, "Gaji Rp500.000 per bulan"));
  assert.ok(states(1_500_000, "Gaji 1,5 - 2 juta"));
  assert.ok(!states(500_000, "Gaji Rp5.000.000 per bulan"), "a number the quote does not state");
  assert.ok(!states(150_000, "Upah Rp150.000 per hari"));
  assert.ok(!states(150_000, "Upah Rp150.000", "Upah Rp150.000/hari"));
  assert.ok(!states(4_000_000, "Gaji pokok Rp4.000.000", "Gaji pokok Rp4.000.000 + tunjangan tetap Rp2.000.000"));
  assert.ok(!states(1_500_000, "Gaji Rp1.500.000", "Kasir part time. Gaji Rp1.500.000"));
  assert.ok(!states(1_000_000, "Rp1.000.000 per bulan", "Program magang. Rp1.000.000 per bulan"));
  assert.ok(states(500_000, "Gaji Rp500.000", "Staf internal. Gaji Rp500.000 per bulan"));
  assert.ok(!states(500_000, "Gaji Rp500.000", "Gaji kompetitif"), "a quote that is not in the ad");
});
