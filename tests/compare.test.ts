import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeAd } from "../src/lib/ad/analyze-ad.ts";
import type { generateJson } from "../src/lib/ai/generate.ts";
import { historyDetail } from "../src/lib/db/history.ts";
import { compareAdWithContract, type ContractTerms } from "../src/lib/legal/compare.ts";

const contract = (terms: Partial<ContractTerms> = {}): ContractTerms => ({ monthlyWage: 4_000_000, contractType: "PKWT", durationMonths: 12, probationMonths: null, ...terms });
const verdicts = (found: ReturnType<typeof compareAdWithContract>) => Object.fromEntries(found.map((f) => [f.field, f.verdict]));

test("a contract wage below the advertised wage is red, equal or higher is green", () => {
  assert.deepEqual(compareAdWithContract({ monthlyWage: 5_000_000 }, contract()), [{ field: "wage", ad: 5_000_000, contract: 4_000_000, verdict: "red" }]);
  assert.equal(verdicts(compareAdWithContract({ monthlyWage: 4_000_000 }, contract())).wage, "green");
  assert.equal(verdicts(compareAdWithContract({ monthlyWage: 3_000_000 }, contract())).wage, "green");
});

test("a less secure job type than the ad promised is red, the same or a more secure one is green", () => {
  assert.equal(verdicts(compareAdWithContract({ jobType: "PKWTT" }, contract({ contractType: "PKWT" }))).jobType, "red");
  assert.equal(verdicts(compareAdWithContract({ jobType: "PKWT" }, contract({ contractType: "magang" }))).jobType, "red");
  assert.equal(verdicts(compareAdWithContract({ jobType: "PKWT" }, contract({ contractType: "PKWT" }))).jobType, "green");
  assert.equal(verdicts(compareAdWithContract({ jobType: "PKWT" }, contract({ contractType: "PKWTT" }))).jobType, "green");
});

test("a different length is yellow and the same length is green", () => {
  assert.equal(verdicts(compareAdWithContract({ durationMonths: 6 }, contract({ durationMonths: 12 }))).duration, "yellow");
  assert.equal(verdicts(compareAdWithContract({ durationMonths: 12 }, contract({ durationMonths: 6 }))).duration, "yellow");
  assert.equal(verdicts(compareAdWithContract({ durationMonths: 12 }, contract({ durationMonths: 12 }))).duration, "green");
});

test("a longer probation than the ad stated is yellow, and an ad that states none is compared too", () => {
  assert.equal(verdicts(compareAdWithContract({ probationMonths: 1 }, contract({ probationMonths: 3 }))).probation, "yellow");
  assert.equal(verdicts(compareAdWithContract({ probationMonths: 0 }, contract({ probationMonths: 3 }))).probation, "yellow");
  assert.equal(verdicts(compareAdWithContract({ probationMonths: 3 }, contract({ probationMonths: 3 }))).probation, "green");
});

test("a term is only compared when both sides state it", () => {
  assert.deepEqual(compareAdWithContract({}, contract()), []);
  assert.deepEqual(compareAdWithContract({ monthlyWage: null, jobType: "unknown", durationMonths: null, probationMonths: null }, contract()), []);
  assert.deepEqual(compareAdWithContract({ monthlyWage: 5_000_000, durationMonths: 6 }, contract({ monthlyWage: null, durationMonths: null })), []);
  assert.deepEqual(compareAdWithContract({ probationMonths: 3 }, contract({ probationMonths: null })), []);
  assert.deepEqual(compareAdWithContract({ jobType: "PKWT" }, contract({ contractType: "unknown" })), []);
});

test("the comparison lists the terms in a fixed order", () => {
  const found = compareAdWithContract(
    { monthlyWage: 5_000_000, jobType: "PKWTT", durationMonths: 12, probationMonths: 1 },
    contract({ probationMonths: 3 }),
  );
  assert.deepEqual(found.map((f) => f.field), ["wage", "jobType", "duration", "probation"]);
});

const savedAd = { role: "Admin", company: "PT Maju", summary: "s", flags: [] };

test("a saved ad check keeps what the ad promised, and an older one without it is still readable", () => {
  const fresh = historyDetail("ad", { ...savedAd, promisedWage: 5_000_000, jobType: "PKWTT", durationMonths: null, probationMonths: 3 });
  assert.ok(fresh && fresh.kind === "ad");
  assert.deepEqual([fresh.result.promisedWage, fresh.result.jobType, fresh.result.durationMonths, fresh.result.probationMonths], [5_000_000, "PKWTT", null, 3]);
  const older = historyDetail("ad", savedAd);
  assert.ok(older && older.kind === "ad");
  assert.equal(older.result.jobType, undefined);
  const garbled = historyDetail("ad", { ...savedAd, promisedWage: "a lot", jobType: "PKWT" });
  assert.ok(garbled && garbled.kind === "ad");
  assert.equal(garbled.result.promisedWage, undefined);
});

test("analyzeAd returns the pay, job type, length and probation the ad promises", async () => {
  const generate = (async () => ({
    summary: "s",
    role: "Admin",
    company: "PT Maju",
    flags: [],
    inclusiveRewrite: "",
    monthlyWage: 5_000_000,
    wageQuote: null,
    province: null,
    jobType: "PKWT",
    durationMonths: 12,
    probationMonths: null,
  })) as unknown as typeof generateJson;
  const check = await analyzeAd({ text: "PT Maju membuka lowongan staf admin kontrak 12 bulan gaji Rp 5.000.000.", lang: "en", mode: "fast" }, { generate });
  assert.deepEqual([check.promisedWage, check.jobType, check.durationMonths, check.probationMonths], [5_000_000, "PKWT", 12, null]);
  assert.equal("wageQuote" in check || "monthlyWage" in check, false);
});
