import { test } from "node:test";
import assert from "node:assert/strict";
import { ResultRequest } from "../src/lib/mail/result-request.ts";
import { losesText, pdfSafe, renderResultPdf } from "../src/lib/pdf/render.ts";
import { extractPdf } from "../src/lib/review/extract.ts";
import { buildReport, pdfFileName } from "../src/lib/pdf/report.ts";

const ad = ResultRequest.parse({
  kind: "ad",
  lang: "en",
  result: {
    role: "Admin",
    company: "",
    summary: "Summary",
    flags: [
      { quote: "Max age 25", verdict: "red", ruleId: "age-limit", explanation: "Age limit.", source: "Fake Law 1/2099 Article 9", questionToAsk: "Why?" },
      { quote: "Must be cheerful", verdict: "yellow", ruleId: "other", explanation: "Vague.", source: "Fake Law 2/2099", questionToAsk: "What?" },
    ],
    match: {
      score: 50,
      summary: "Partly",
      suitability: { level: "weak", why: ["Knows Excel"], whyNot: ["No experience"] },
      requirements: [{ requirement: "Excel", status: "met", evidence: "Excel", tip: "Show a project" }],
    },
  },
});

const said = (request: ResultRequest) => buildReport(request).blocks.map((b) => ("label" in b ? `${b.label} ${b.text}` : b.text)).join("\n");

test("an ad report holds the findings and both sides of the job fit", () => {
  const text = said(ad);
  for (const part of ["Max age 25", "Age limit", "Knows Excel", "No experience", "50%", "Show a project", "Not in our rule list"]) assert.match(text, new RegExp(part));
  assert.equal(buildReport(ad).subject, "Job Ad Check: Admin");
});

test("the legal basis in a report comes from the rule list, not from the sent result", () => {
  const text = said(ad);
  assert.match(text, /UU 27\/2026 Pasal 6/);
  assert.doesNotMatch(text, /Fake Law/);
});

test("a contract report states the number checks in words", () => {
  const request = ResultRequest.parse({
    kind: "contract",
    lang: "id",
    result: { contractType: "PKWT", summary: "s", clauses: [], numberChecks: [{ ruleId: "minimum-wage", verdict: "red", found: 2000000, limit: 2300000, basis: "UMP" }] },
  });
  assert.match(said(request), /Rp2\.000\.000 di bawah UMP/);
});

test("pdfSafe keeps Latin text and punctuation and replaces what the font cannot draw", () => {
  assert.equal(pdfSafe("Gaji ≥ Rp1 “baik” – é\r\nok"), "Gaji >= Rp1 “baik” – é\nok");
  assert.equal(pdfSafe("a 漢字 👍🏽 \u0007"), "a [?] [?] [?]");
  assert.equal(losesText("Gaji ≥ Rp1 “baik” – é"), false);
  assert.equal(losesText("Bahasa 中文"), true);
});

test("a long result renders as a PDF with several pages", async () => {
  const request = ResultRequest.parse({
    kind: "interview",
    lang: "en",
    result: {
      role: "Admin",
      candidateSnapshot: "x ".repeat(1400),
      questions: Array(30).fill({ question: "Why? ".repeat(30), category: "role", whyTailored: "because ".repeat(100), answerTips: "tip ".repeat(200) }),
    },
  });
  const pdf = await renderResultPdf(request);
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  const pages = pdf.toString("latin1").match(/\/Type \/Page\b/g)?.length ?? 0;
  assert.ok(pages > 3 && pages < 40, `pages: ${pages}`);
});

test("a PDF with characters the font cannot draw says so instead of silently showing question marks", async () => {
  const request = ResultRequest.parse({ kind: "interview", lang: "en", result: { role: "Admin 行政", candidateSnapshot: "ok", questions: [] } });
  const pdf = await extractPdf(new Uint8Array(await renderResultPdf(request)));
  const text = pdf.segments.map((s) => s.text).join(" ");
  assert.match(text, /Admin \[\?\]/);
  assert.ok(text.includes("cannot be shown in this PDF"));
});

test("the PDF file name uses the date in Jakarta, not in UTC", () => {
  assert.equal(pdfFileName("ad", new Date("2026-11-29T18:30:00Z")), "cek-kerja-ad-2026-11-30.pdf");
  assert.equal(pdfFileName("contract", new Date("2026-11-30T16:59:00Z")), "cek-kerja-contract-2026-11-30.pdf");
});

test("an export is accepted only when the result is exactly what the server signed", async () => {
  const { isUnchanged, sealed } = await import("../src/lib/mail/seal.ts");
  const { ResultRequest } = await import("../src/lib/mail/result-request.ts");
  const match = { score: 50, summary: "s", suitability: { level: "possible", why: [], whyNot: [] }, requirements: [] };
  const ad = { role: "r", company: "c", summary: "s", flags: [], adText: "kept out of the report" };
  const signed = JSON.parse(JSON.stringify(sealed("ad", ad, "secret")));
  const signedMatch = sealed("match", match, "secret");
  const request = (result: unknown) => ResultRequest.parse({ kind: "ad", lang: "en", result });
  assert.equal(isUnchanged(request(signed), "secret"), true);
  assert.equal(isUnchanged(request({ ...signed, match: signedMatch }), "secret"), true);
  assert.equal(isUnchanged(request({ ...signed, summary: "changed" }), "secret"), false);
  assert.equal(isUnchanged(request({ ...signed, match: { ...signedMatch, score: 100 } }), "secret"), false);
  assert.equal(isUnchanged(request({ ...signed, match }), "secret"), false);
  assert.equal(isUnchanged(request(ad), "secret"), false);
  assert.equal(isUnchanged(request(signed), "other"), false);
  assert.equal(isUnchanged(request(ad), null), true);
});
