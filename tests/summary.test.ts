import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport } from "../src/lib/pdf/report.ts";
import { buildEmail } from "../src/lib/mail/email-request.ts";
import { MAX_POINTS, summarizeResult } from "../src/lib/summary/summarize.ts";

const clause = (verdict: "red" | "yellow" | "green", title: string, ruleId = "other", explanation = "Penjelasan pertama. Penjelasan kedua.") => ({
  title,
  text: "teks klausul",
  verdict,
  ruleId,
  explanation,
  questionToAsk: "tanya?",
});

const contract = (clauses: ReturnType<typeof clause>[], numberChecks: { ruleId: string; verdict: "red" | "yellow" | "green"; found: number; limit: number }[] = []) => ({
  contractType: "PKWT",
  summary: "Ringkasan AI kontrak.",
  clauses,
  numberChecks,
  negotiationMessage: "Halo HR",
});

test("a contract summary counts what to ask, picks the worst first and stops at three points", () => {
  const result = contract([
    clause("yellow", "Jam kerja"),
    clause("green", "Hak cuti"),
    clause("red", "Masa percobaan"),
    clause("red", "Denda"),
    clause("yellow", "Lembur"),
  ]);
  const summary = summarizeResult({ kind: "contract", lang: "id", result });
  assert.equal(summary.level, "red");
  assert.match(summary.headline, /^4 klausul/);
  assert.equal(summary.lead, "Ringkasan AI kontrak.");
  assert.equal(summary.points.length, MAX_POINTS);
  assert.ok(summary.points[0].startsWith("Masa percobaan:") && summary.points[1].startsWith("Denda:"));
  assert.equal(summary.points[0], "Masa percobaan: Penjelasan pertama.");
});

test("a number check comes before clauses and its clause is not listed twice", () => {
  const result = contract(
    [clause("red", "Upah", "minimum-wage"), clause("yellow", "Lembur")],
    [{ ruleId: "minimum-wage", verdict: "red", found: 1_000_000, limit: 2_000_000 }],
  );
  const summary = summarizeResult({ kind: "contract", lang: "en", result });
  assert.equal(summary.points.length, 2);
  assert.match(summary.points[0], /1\.000\.000/);
  assert.ok(summary.points[1].startsWith("Lembur:"));
  assert.ok(!summary.points.some((point) => point.startsWith("Upah:")));
});

test("a contract with only green clauses is green and says nothing needs asking", () => {
  const summary = summarizeResult({ kind: "contract", lang: "en", result: contract([clause("green", "Hak cuti")]) });
  assert.equal(summary.level, "green");
  assert.equal(summary.headline, "No clauses to ask about.");
  assert.deepEqual(summary.points, []);
  assert.match(summary.next, /read the whole contract/);
});

const flag = (verdict: "red" | "yellow" | "green", ruleId: string, quote: string) => ({ quote, verdict, ruleId, explanation: "e", questionToAsk: "q" });

test("an ad summary lists flagged requirements with their quote and adds the CV match", () => {
  const long = "x".repeat(300);
  const result = {
    role: "Admin",
    company: "PT Maju",
    summary: "Ringkasan iklan.",
    flags: [flag("yellow", "age-limit", "maks 25 tahun"), flag("red", "appearance", long), flag("green", "other", "ok")],
    match: { score: 60, summary: "s", suitability: { level: "possible" as const, why: [], whyNot: [] }, requirements: [] },
  };
  const summary = summarizeResult({ kind: "ad", lang: "id", result });
  assert.equal(summary.level, "red");
  assert.equal(summary.headline, "2 syarat perlu kamu tanyakan.");
  assert.equal(summary.points.length, 3);
  assert.ok(summary.points[0].length < 130 && summary.points[0].endsWith("…”"));
  assert.equal(summary.points[2], "Kecocokan dengan CV kamu: Bisa dicoba (60%)");
});

test("a clean ad is green and an unscored match leaves out the percentage", () => {
  const result = {
    role: "Admin",
    company: "",
    summary: "s",
    flags: [],
    match: { score: null, summary: "s", suitability: { level: "weak" as const, why: [], whyNot: [] }, requirements: [] },
  };
  const summary = summarizeResult({ kind: "ad", lang: "en", result });
  assert.equal(summary.level, "green");
  assert.equal(summary.headline, "No requirements to ask about.");
  assert.deepEqual(summary.points, ["Match with your CV: Weak fit"]);
});

test("an interview summary counts the questions by category and the questions to ask back", () => {
  const question = (category: string) => ({ question: "q", category, whyTailored: "w", answerTips: "t" });
  const result = {
    role: "Admin",
    company: "PT Maju",
    candidateSnapshot: "snap",
    questions: [question("role"), question("role"), question("behavioral")],
    questionsToAskThem: ["a"],
  };
  const summary = summarizeResult({ kind: "interview", lang: "en", result });
  assert.equal(summary.level, "info");
  assert.equal(summary.headline, "3 practice questions are ready.");
  assert.deepEqual(summary.points, ["It covers: Role 2, Behaviour 1.", "1 question for you to ask the company."]);
  assert.equal(summarizeResult({ kind: "interview", lang: "en", result: { ...result, questions: [question("role")], questionsToAskThem: [] } }).headline, "1 practice question is ready.");
});

test("the PDF report starts with the quick summary before the details", () => {
  const request = { kind: "contract" as const, lang: "en" as const, result: contract([clause("red", "Masa percobaan")]) };
  const { blocks } = buildReport(request);
  assert.deepEqual(blocks[0], { type: "heading", text: "Quick summary" });
  assert.deepEqual(blocks[1], { type: "verdict", verdict: "red", text: "1 clause to ask about." });
  assert.ok(blocks.some((block) => block.type === "bullet" && block.text.startsWith("Masa percobaan")));
  assert.ok(blocks.findIndex((block) => block.type === "label" && block.label === "Next step:") < blocks.findIndex((block) => block.type === "heading" && block.text !== "Quick summary"));
  const interview = buildReport({ kind: "interview", lang: "id", result: { role: "A", company: "B", candidateSnapshot: "s", questions: [], questionsToAskThem: [] } });
  assert.deepEqual(interview.blocks[1], { type: "title", text: "0 pertanyaan latihan sudah disiapkan." });
});

test("the result email shows the quick summary and escapes the text", async () => {
  const request = {
    kind: "contract" as const,
    lang: "en" as const,
    to: "someone@example.com",
    result: contract([clause("red", "<b>Denda</b>", "other", "Bad & <i>risky</i>. More.")]),
  };
  const { mail } = await buildEmail(request);
  assert.match(mail.html, /Quick summary/);
  assert.match(mail.html, /1 clause to ask about\./);
  assert.match(mail.html, /&lt;b&gt;Denda&lt;\/b&gt;: Bad &amp; &lt;i&gt;risky&lt;\/i&gt;\./);
  assert.ok(!mail.html.includes("<b>Denda</b>"));
  assert.match(mail.text ?? "", /Quick summary\n1 clause to ask about\.\n- <b>Denda<\/b>: Bad & <i>risky<\/i>\.\nNext step: /);
});
