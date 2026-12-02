import assert from "node:assert/strict";
import test from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addRelatedArticles, applyNumberChecks } from "../src/lib/ai/analyze.ts";
import type { ContractResult } from "../src/lib/ai/schemas.ts";
import { LAWS, ayatOf, citedText, citedTexts } from "../src/lib/legal/corpus.ts";
import { LAW_SEARCH, MAX_RELATED, MIN_SIMILARITY, articleRows, ingestBatches, lawSearch, relatedArticles } from "../src/lib/legal/retrieve.ts";
import { RULES } from "../src/lib/legal/rules.ts";

const law = LAWS["uu-27-2026"];

test("the corpus holds every article of UU 27/2026 with its official source", () => {
  assert.equal(Object.keys(law.articles).length, 313);
  assert.match(law.url, /^https:\/\/jdih\.kemnaker\.go\.id\//);
  assert.ok(Object.values(law.articles).every((text) => text.length > 20));
  assert.match(law.articles["311"], /Nomor 13 Tahun 2003/);
});

test("every rule citation points at an article in the corpus, and at its ayat when one is named", () => {
  for (const rule of RULES) {
    assert.ok(rule.cite.length > 0, rule.id);
    for (const cite of rule.cite) {
      assert.ok(law.articles[cite.article], `${rule.id} Pasal ${cite.article}`);
      if (cite.ayat) assert.ok(ayatOf(law.articles[cite.article], cite.ayat), `${rule.id} ayat ${cite.ayat}`);
    }
  }
});

test("cited articles say what the number checks enforce", () => {
  assert.match(citedText({ law: "uu-27-2026", article: "38" })!.text, /paling lama 6 \(enam\) bulan/);
  assert.match(citedText({ law: "uu-27-2026", article: "82", ayat: 2 })!.text, /paling lama 2 \(dua\) tahun/);
  assert.match(citedText({ law: "uu-27-2026", article: "86" })!.text, /tidak dapat mensyaratkan adanya masa percobaan/);
});

test("ayatOf returns only the asked ayat and null when it is missing", () => {
  const text = "(1) Satu.\na. huruf;\n(2) Dua.\n(3) Tiga.";
  assert.equal(ayatOf(text, 1), "(1) Satu.\na. huruf;");
  assert.equal(ayatOf(text, 3), "(3) Tiga.");
  assert.equal(ayatOf(text, 4), null);
});

test("citedText labels the article and ayat, and skips unknown laws or articles", () => {
  assert.equal(citedText({ law: "uu-27-2026", article: "140", ayat: 5 })?.label, "UU 27/2026 Pasal 140 ayat (5)");
  assert.equal(citedText({ law: "uu-27-2026", article: "6" })?.label, "UU 27/2026 Pasal 6");
  assert.deepEqual(citedTexts([{ law: "uu-1-1900", article: "1" }, { law: "uu-27-2026", article: "999" }]), []);
});

test("articleRows gives one row per article with a stable id", () => {
  const rows = articleRows([law]);
  assert.equal(rows.length, 313);
  assert.equal(rows[85].id, "uu-27-2026:86");
  assert.match(rows[85].input, /^UU 27\/2026 tentang Pelindungan Ketenagakerjaan Pasal 86\n/);
});

const fakeDb = (similarity: number, calls: unknown[] = []) =>
  ({
    rpc: async (name: string, args: unknown) => {
      calls.push([name, args]);
      return { data: [{ law: "uu-27-2026", article: "78", similarity }], error: null };
    },
  }) as unknown as SupabaseClient;
const embed = async (texts: string[]) => texts.map(() => [0.1, 0.2]);

test("relatedArticles keeps close matches and drops weak ones", async () => {
  const calls: unknown[] = [];
  const [close] = await relatedArticles(["Ijazah asli ditahan"], fakeDb(MIN_SIMILARITY, calls), embed);
  assert.equal(close?.label, "UU 27/2026 Pasal 78");
  assert.deepEqual(calls, [["match_law_articles", { query_embedding: "[0.1,0.2]", match_count: 1 }]]);
  assert.deepEqual(await relatedArticles(["Gaji tanggal 25"], fakeDb(MIN_SIMILARITY - 0.01), embed), [null]);
});

test("law search follows the AI provider, with its own column and threshold", async () => {
  const before = process.env.AI_PROVIDER;
  try {
    process.env.AI_PROVIDER = "gemini";
    assert.equal(lawSearch(), LAW_SEARCH.gemini);
    process.env.AI_PROVIDER = "nim";
    assert.deepEqual([lawSearch().column, lawSearch().rpc], ["embedding_nim", "match_law_articles_nim"]);
    const calls: unknown[] = [];
    const [close] = await relatedArticles(["a"], fakeDb(LAW_SEARCH.nim.minSimilarity, calls), embed);
    assert.equal(close?.label, "UU 27/2026 Pasal 78");
    assert.equal((calls[0] as [string])[0], "match_law_articles_nim");
    assert.deepEqual(await relatedArticles(["a"], fakeDb(LAW_SEARCH.nim.minSimilarity - 0.01), embed), [null]);
  } finally {
    if (before === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = before;
  }
});

test("relatedArticles returns nothing without a database, on errors, and past the cap", async () => {
  assert.deepEqual(await relatedArticles(["a"], null, embed), [null]);
  const failing = async () => {
    throw new Error("quota");
  };
  assert.deepEqual(await relatedArticles(["a", "b"], fakeDb(0.9), failing), [null, null]);
  const many = Array.from({ length: MAX_RELATED + 2 }, (_, i) => `clause ${i}`);
  const out = await relatedArticles(many, fakeDb(0.9), embed);
  assert.equal(out.filter(Boolean).length, MAX_RELATED);
  assert.equal(out.at(-1), null);
});

const contract = (clauses: ContractResult["clauses"]): ContractResult => ({
  contractType: "PKWT",
  monthlyWage: null,
  city: null,
  province: null,
  durationMonths: null,
  probationMonths: null,
  weeklyHours: null,
  annualLeaveDays: null,
  clauses,
  summary: "",
  negotiationMessage: "",
});
const clause = (ruleId: string, verdict: "red" | "yellow" | "green", text = ruleId) => ({
  title: ruleId,
  text,
  verdict,
  ruleId,
  explanation: "",
  questionToAsk: "",
});

test("contract clauses carry the article text of their rule", () => {
  const out = applyNumberChecks(contract([clause("pkwt-probation", "red"), clause("made-up", "red")]), null);
  assert.deepEqual(out.clauses[0].citations.map((c) => c.label), ["UU 27/2026 Pasal 86"]);
  assert.deepEqual(out.clauses[1].citations, []);
});

test("only uncovered yellow or red clauses are searched for a related article", async () => {
  const asked: string[][] = [];
  const check = applyNumberChecks(
    contract([clause("pkwt-probation", "red"), clause("x", "yellow", "Ijazah ditahan"), clause("x", "green", "Gaji")]),
    null,
  );
  const out = await addRelatedArticles(check, async (texts) => {
    asked.push(texts);
    return texts.map(() => citedText({ law: "uu-27-2026", article: "78" }));
  });
  assert.deepEqual(asked, [["Ijazah ditahan"]]);
  assert.deepEqual(out.clauses.map((c) => c.related?.label ?? null), [null, "UU 27/2026 Pasal 78", null]);
  assert.equal(check.clauses[1].related, null);
});

test("the law text has no known reading errors and numbers its paragraphs in order", async () => {
  const { readFileSync } = await import("node:fs");
  const { articles } = JSON.parse(readFileSync(new URL("../data/laws/uu-27-2026.json", import.meta.url), "utf8")) as { articles: Record<string, string> };
  for (const [number, text] of Object.entries(articles)) {
    assert.doesNotMatch(text, /[€$]|\^|[a-z]E[lr]|Ern\b|\bl\dl\b/, `Pasal ${number}`);
    const marks = [...text.matchAll(/(?:^|\n)\((\d{1,2})\) /g)].map((m) => Number(m[1]));
    assert.deepEqual(marks, marks.map((_, i) => i + 1), `Pasal ${number}`);
  }
});

test("ingest embeds changed articles and ones missing this provider's vector", () => {
  const rows = articleRows([law]).slice(0, 4);
  const stored = [
    { id: rows[0].id, body: rows[0].body },
    { id: rows[1].id, body: "old text" },
    { id: rows[2].id, body: rows[2].body },
  ];
  const [changed, missing] = ingestBatches(rows, stored, [rows[2].id], LAW_SEARCH.nim.column);
  assert.deepEqual(changed.rows.map((r) => r.id), [rows[1].id, rows[3].id]);
  assert.deepEqual(changed.stale, { embedding: null });
  assert.deepEqual(missing.rows.map((r) => r.id), [rows[2].id]);
  assert.deepEqual(missing.stale, {});
  assert.deepEqual(ingestBatches(rows, rows, [], LAW_SEARCH.gemini.column).map((b) => b.rows.length), [0, 0]);
});

const SUSPICIOUS = {
  "an ayat number without its closing bracket": /\(\d{1,3}(?![\d)])/,
  "a digit read as a letter": /(?<=\d)[lIOo](?=[\d\W])|(?<=[\s(])[lI](?=\d)|Pa l|Pasc\./,
  "a percent sign read as o/o": /o\/o/,
  "a dot inside a word": /[a-z]\.[a-z]/,
  "text from a page header": /PRESIDEN|REPUBLIK INDONESIA,|REIPUBUK|SK No/,
};

test("the law text has no reading errors left over from the scanned pages", () => {
  for (const [problem, pattern] of Object.entries(SUSPICIOUS)) {
    const found = Object.entries(law.articles).filter(([, text]) => pattern.test(text)).map(([article]) => article);
    assert.deepEqual(found, [], `${problem} in Pasal ${found.join(", ")}`);
  }
});

test("articles checked against the official pages read as printed", () => {
  assert.match(law.articles["160"], /Rp6\.000\.000\.000\.000,00 \(enam triliun rupiah\)/);
  assert.match(law.articles["23"], /Pasal 22, dikenai sanksi administratif/);
  assert.match(law.articles["145"], /Pasal 144 ayat \(4\)/);
  assert.match(law.articles["281"], /Pasal 116 ayat \(2\)/);
  assert.match(law.articles["313"], /Lembaran Negara Republik Indonesia\.$/);
});
