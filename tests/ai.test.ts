import { test } from "node:test";
import assert from "node:assert/strict";
import { modelsFor } from "../src/lib/ai/gemini.ts";
import { withRetry, fileToPart } from "../src/lib/ai/generate.ts";
import { ContractResult, AdResult } from "../src/lib/ai/schemas.ts";
import { BadRequest, checkFile, handle, langOf, modeOf } from "../src/lib/http.ts";
import { analyzeContract, applyNumberChecks, contractPrompt } from "../src/lib/ai/analyze.ts";
import type { generateJson } from "../src/lib/ai/generate.ts";
import { strings } from "../src/lib/i18n.ts";
import { numberLine } from "../src/lib/legal/number-line.ts";

const fail = (status?: number, message = `HTTP ${status}`) => Object.assign(new Error(message), status ? { status } : {});
const quiet = () => (console.warn = console.error = () => {});
quiet();

test("withRetry falls back to the next model when the first is busy", async () => {
  const tried: string[] = [];
  const out = await withRetry(async (m) => (tried.push(m), m === "a" ? Promise.reject(fail(503)) : `ok:${m}`), ["a", "b"], 1);
  assert.equal(out, "ok:b");
  assert.deepEqual(tried, ["a", "b"]);
});

test("withRetry treats timeouts and rate limits as retryable", async () => {
  assert.equal(await withRetry(async (m) => (m === "a" ? Promise.reject(fail(undefined, "Request timeout")) : m), ["a", "b"], 1), "b");
  assert.equal(await withRetry(async (m) => (m === "a" ? Promise.reject(fail(429)) : m), ["a", "b"], 1), "b");
});

test("withRetry gives a clear message when every model fails", async () => {
  await assert.rejects(withRetry(() => Promise.reject(fail(503)), ["a", "b"], 1), /busy right now/);
});

test("withRetry does not retry client errors", async () => {
  let calls = 0;
  await assert.rejects(withRetry(async () => (calls++, Promise.reject(fail(400))), ["a", "b"], 1), /HTTP 400/);
  assert.equal(calls, 1);
});

test("withRetry moves on when a model returns broken JSON", async () => {
  assert.equal(await withRetry(async (m) => (m === "a" ? JSON.parse('{"cut') : m), ["a", "b"], 1), "b");
});

test("withRetry moves on when a model answers {} that fails the schema", async () => {
  assert.equal(await withRetry(async (m) => (m === "a" ? ContractResult.parse({}) : "ok"), ["a", "b"], 1), "ok");
});

test("withRetry with no models fails clearly", async () => {
  await assert.rejects(withRetry(async () => "x", [], 1), /No model configured/);
});

test("modelsFor: fast uses only Flash-Lite, smart tries Flash then falls back to Flash-Lite", () => {
  assert.deepEqual(modelsFor("fast"), ["gemini-flash-lite-latest", "gemini-flash-lite-latest"]);
  const smart = modelsFor("smart");
  assert.equal(smart[0], process.env.GEMINI_MODEL || "gemini-flash-latest");
  assert.equal(smart.at(-1), "gemini-flash-lite-latest");
});

test("schemas reject an unknown verdict and accept a valid ad result", () => {
  const flag = { quote: "Usia maks 25", verdict: "red", ruleId: "age", explanation: "x", questionToAsk: "y" };
  const ad = { summary: "s", role: "r", company: "c", flags: [flag], inclusiveRewrite: "w", monthlyWage: null, wageQuote: null, province: null };
  assert.equal(AdResult.parse(ad).flags[0].verdict, "red");
  assert.throws(() => AdResult.parse({ ...ad, flags: [{ ...flag, verdict: "orange" }] }));
});

test("fileToPart encodes the file as base64 inline data", async () => {
  const part = await fileToPart(new File(["hi"], "a.pdf", { type: "application/pdf" }));
  assert.deepEqual(part, { inlineData: { mimeType: "application/pdf", data: "aGk=" } });
});

test("langOf and modeOf fall back to Indonesian and fast", () => {
  assert.equal(langOf("en"), "en");
  assert.equal(langOf("fr"), "id");
  assert.equal(langOf(undefined), "id");
  assert.equal(modeOf("smart"), "smart");
  assert.equal(modeOf("SMART"), "fast");
  assert.equal(modeOf(null), "fast");
});

test("checkFile accepts PDF and images up to 8 MB and rejects the rest", () => {
  const pdf = new File(["x"], "c.pdf", { type: "application/pdf" });
  assert.equal(checkFile(pdf, "Contract"), pdf);
  assert.throws(() => checkFile(null, "Contract"), /missing/);
  assert.throws(() => checkFile(new File([], "e.pdf", { type: "application/pdf" }), "Contract"), { code: "fileEmpty" });
  assert.throws(() => checkFile(new File(["x"], "a.docx", { type: "application/msword" }), "Contract"), /PDF, PNG/);
  const big = new File([new Uint8Array(8 * 1024 * 1024 + 1)], "b.pdf", { type: "application/pdf" });
  assert.throws(() => checkFile(big, "Contract"), /8 MB/);
  const exact = new File([new Uint8Array(8 * 1024 * 1024)], "ok.pdf", { type: "application/pdf" });
  assert.equal(checkFile(exact, "Contract"), exact);
});

test("handle returns JSON, 400 for BadRequest, and hides internal 500 details", async () => {
  const req = new Request("http://x/api");
  const ok = await handle(async () => ({ a: 1 }))(req);
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { a: 1 });

  const bad = await handle(async () => { throw new BadRequest("text is missing"); })(req);
  assert.equal(bad.status, 400);
  assert.deepEqual(await bad.json(), { error: "text is missing" });

  const crash = await handle(async () => { throw new Error("db password wrong at 10.0.0.1"); })(req);
  assert.equal(crash.status, 500);
  assert.doesNotMatch((await crash.json()).error, /10\.0\.0\.1/);

  const busy = await handle(() => withRetry(() => Promise.reject(fail(503)), ["a"], 1))(req);
  assert.equal(busy.status, 500);
  assert.match((await busy.json()).error, /busy right now/);
});

test("handle adds a code the page can translate, without leaking details", async () => {
  const req = new Request("http://x/api");
  const quiet = console.error;
  console.error = () => {};
  try {
    const missing = await handle(async () => checkFile(null, "Contract"))(req);
    assert.deepEqual(await missing.json(), { error: "Contract: file is missing", code: "fileMissing" });
    const type = await handle(async () => checkFile(new File(["x"], "a.docx", { type: "application/msword" }), "Contract"))(req);
    assert.equal((await type.json()).code, "fileType");
    const busy = await handle(() => withRetry(() => Promise.reject(fail(503)), ["a"], 1))(req);
    assert.equal((await busy.json()).code, "busy");
    const crash = await handle(async () => { throw new Error("secret at 10.0.0.1"); })(req);
    assert.deepEqual(await crash.json(), { error: "Something went wrong. Try again.", code: "unknown" });
  } finally {
    console.error = quiet;
  }
});

const clause = (ruleId: string, verdict: "red" | "yellow" | "green") => ({ title: "t", text: "x", verdict, ruleId, explanation: "e", questionToAsk: "q" });

const contract = (over: Partial<ContractResult>) =>
  ContractResult.parse({
    contractType: "PKWT",
    summary: "s",
    monthlyWage: null,
    city: null,
    province: null,
    durationMonths: null,
    probationMonths: null,
    weeklyHours: null,
    annualLeaveDays: null,
    clauses: [],
    negotiationMessage: "m",
    ...over,
  });

test("probation, weekly hours and annual leave are judged by code only when a stated number breaks the limit", () => {
  const broken = applyNumberChecks(
    contract({ probationMonths: 3, weeklyHours: 48, annualLeaveDays: 0, clauses: [clause("pkwt-probation", "green"), clause("working-hours", "green"), clause("annual-leave", "red")] }),
    null,
  );
  assert.deepEqual(broken.clauses.map((c) => c.verdict), ["red", "yellow", "yellow"]);
  assert.deepEqual(broken.numberChecks.map((f) => f.ruleId), ["pkwt-probation", "working-hours", "annual-leave"]);
  const long = applyNumberChecks(contract({ contractType: "PKWTT", probationMonths: 6, clauses: [clause("probation-length", "green")] }), null);
  assert.equal(long.clauses[0].verdict, "red");
  const fine = applyNumberChecks(
    contract({ contractType: "PKWTT", probationMonths: 3, weeklyHours: 40, annualLeaveDays: 12, clauses: [clause("probation-length", "red"), clause("working-hours", "yellow")] }),
    null,
  );
  assert.deepEqual(fine.numberChecks, []);
  assert.deepEqual(fine.clauses.map((c) => c.verdict), ["red", "yellow"]);
  const short = applyNumberChecks(contract({ durationMonths: 6, probationMonths: 0, annualLeaveDays: 0 }), null);
  assert.deepEqual(short.numberChecks.map((f) => f.ruleId), ["pkwt-length"]);
  assert.deepEqual(applyNumberChecks(contract({ contractType: "magang", weeklyHours: 48, annualLeaveDays: 0 }), null).numberChecks, []);
  assert.equal(numberLine(broken.numberChecks[1], strings.en.kontrak), "Working hours of 48 a week are over 40. Check that the extra hours are paid as overtime.");
});

test("applyNumberChecks lets code decide number rules and never the model", () => {
  const out = applyNumberChecks(
    contract({
      contractType: "magang",
      durationMonths: 18,
      monthlyWage: 1_000_000,
      clauses: [clause("internship-length", "green"), clause("minimum-wage", "red"), clause("pkwt-probation", "red")],
    }),
    null,
  );
  assert.deepEqual(
    out.clauses.map((c) => [c.ruleId, c.verdict]),
    [
      ["internship-length", "red"],
      ["minimum-wage", "yellow"],
      ["pkwt-probation", "red"],
    ],
  );
  assert.deepEqual(out.numberChecks, [{ ruleId: "internship-length", verdict: "red", found: 18, limit: 6 }]);
});

test("applyNumberChecks uses the provincial minimum wage once it is known", () => {
  const wage = { amount: 4_000_000, place: "Jawa Timur", label: "UMP Jawa Timur 2026", url: "https://example.org" };
  const above = applyNumberChecks(contract({ monthlyWage: 5_000_000, clauses: [clause("minimum-wage", "red")] }), wage);
  assert.equal(above.clauses[0].verdict, "yellow");
  assert.deepEqual(above.numberChecks, [{ ruleId: "minimum-wage", verdict: "yellow", found: 5_000_000, limit: 4_000_000, basis: "UMP Jawa Timur 2026" }]);
  const below = applyNumberChecks(contract({ monthlyWage: 3_000_000, clauses: [clause("minimum-wage", "green")] }), wage);
  assert.equal(below.clauses[0].verdict, "red");
});

test("applyNumberChecks attaches sources and maps unknown or ad-only rules to other", () => {
  const out = applyNumberChecks(contract({ clauses: [clause("pkwt-probation", "red"), clause("made-up", "red"), clause("age-limit", "yellow")] }), null);
  assert.deepEqual(
    out.clauses.map((c) => [c.ruleId, c.source]),
    [
      ["pkwt-probation", "UU 27/2026 Pasal 86"],
      ["other", null],
      ["other", null],
    ],
  );
});

test("contractPrompt lists contract rules only and asks for the chosen language", () => {
  assert.match(contractPrompt("en"), /pkwt-probation/);
  assert.doesNotMatch(contractPrompt("en"), /age-limit/);
  assert.match(contractPrompt("en"), /in English/);
  assert.match(contractPrompt("id"), /in Bahasa Indonesia/);
});

test("analyzeContract sends the file to the model and applies the number checks", async () => {
  let seen: { mime?: string; mode: string } | undefined;
  const generate = (async (_schema: unknown, _system: string, parts: { inlineData?: { mimeType: string } }[], mode: string) => {
    seen = { mime: parts[0].inlineData?.mimeType, mode };
    return contract({ contractType: "PKWT", durationMonths: 72, clauses: [clause("pkwt-length", "green")] });
  }) as unknown as typeof generateJson;
  const file = new File([BLANK_PDF], "kontrak.pdf", { type: "application/pdf" });
  const out = await analyzeContract(file, "id", "smart", generate, async (texts) => texts.map(() => null));
  assert.deepEqual(seen, { mime: "application/pdf", mode: "smart" });
  assert.equal(out.clauses[0].verdict, "red");
});

const BLANK_PDF = new TextEncoder().encode(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
);

test("analyzeContract refuses a file with no clauses instead of a reassuring result", async () => {
  const generate = (async () => contract({ clauses: [] })) as unknown as typeof generateJson;
  const file = new File([BLANK_PDF], "kosong.pdf", { type: "application/pdf" });
  await assert.rejects(analyzeContract(file, "en", "fast", generate, async () => []), { message: strings.en.kontrak.doc.noClauses });
});

test("analyzeContract explains a damaged PDF without calling the model", async () => {
  let called = false;
  const generate = (async () => {
    called = true;
    return contract({});
  }) as unknown as typeof generateJson;
  const file = new File([new Uint8Array([37, 80, 68, 70])], "rusak.pdf", { type: "application/pdf" });
  await assert.rejects(analyzeContract(file, "id", "fast", generate, async () => []), { message: strings.id.kontrak.doc.corrupt });
  assert.equal(called, false);
});

test("an internship allowance is never judged against the minimum wage", () => {
  const wage = { amount: 4_000_000, place: "Jawa Timur", label: "UMP Jawa Timur 2026", url: "https://example.org" };
  const out = applyNumberChecks(contract({ contractType: "magang", monthlyWage: 1_500_000, clauses: [clause("minimum-wage", "red")] }), wage);
  assert.deepEqual(out.numberChecks, []);
  assert.notEqual(out.clauses[0].verdict, "red");
});

test("a wage below every provincial minimum is red even when the province is unknown", () => {
  const low = applyNumberChecks(contract({ monthlyWage: 500_000, clauses: [clause("minimum-wage", "green")] }), null, "en");
  assert.equal(low.clauses[0].verdict, "red");
  assert.match(low.numberChecks[0].basis ?? "", /^lowest provincial minimum wage in our list, the UMP /);
  const unpaid = applyNumberChecks(contract({ monthlyWage: 0, province: "Bali", clauses: [clause("minimum-wage", "green")] }), null);
  assert.equal(unpaid.clauses[0].verdict, "red");
  const unsure = applyNumberChecks(contract({ monthlyWage: 3_000_000, clauses: [clause("minimum-wage", "red")] }), null);
  assert.deepEqual(unsure.numberChecks, []);
  assert.equal(unsure.clauses[0].verdict, "yellow");
});
