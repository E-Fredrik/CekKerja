import { test } from "node:test";
import assert from "node:assert/strict";
import { ResultRequest } from "../src/lib/mail/result-request.ts";
import { pdfSafe, renderResultPdf } from "../src/lib/pdf/render.ts";
import { buildReport } from "../src/lib/pdf/report.ts";

const ad = ResultRequest.parse({
  kind: "ad",
  lang: "en",
  result: {
    role: "Admin",
    company: "",
    summary: "Summary",
    flags: [{ quote: "Max age 25", verdict: "red", ruleId: "age-limit", explanation: "Age limit.", source: null, questionToAsk: "Why?" }],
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
  assert.equal(pdfSafe("a 漢 😀 \u0007"), "a ? ? ?");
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
