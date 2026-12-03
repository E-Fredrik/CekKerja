import { test } from "node:test";
import assert from "node:assert/strict";
import type { generateJson } from "../src/lib/ai/generate.ts";
import type { CvProfile } from "../src/lib/cv/profile.ts";
import { BadRequest } from "../src/lib/http.ts";
import { strings } from "../src/lib/i18n.ts";
import { MAX_AD_CHARS, MAX_REASONS, MAX_REQUIREMENTS, isEvidenceIn, keepGroundedRequirements, matchCv, matchPrompt, matchScore, parseMatchForm, parseMatchRequest, type MatchResult } from "../src/lib/match/match.ts";

const AD = "Dicari Staf Admin. Syarat: menguasai Microsoft Excel, lulusan S1 Akuntansi, pengalaman 1 tahun di bidang administrasi, bisa berbahasa Inggris.";

const CV: CvProfile = {
  name: "Rina",
  headline: "Lulusan baru Akuntansi",
  education: [{ school: "Universitas Ciputra", degree: "S1 Akuntansi", years: "2022 - 2026" }],
  experience: [{ role: "Magang Admin", organisation: "PT Contoh", years: "2025", highlights: ["Merapikan laporan keuangan bulanan di Excel"] }],
  skills: ["Microsoft Excel", "Google Sheets"],
  languages: ["Inggris (menengah)"],
};

const req = (status: MatchResult["requirements"][number]["status"], requirement: string, evidence = "") => ({ requirement, status, evidence, tip: "tip" });

test("matchScore counts met as one and partial as a half, and has no score without requirements", () => {
  assert.equal(matchScore([]), null);
  assert.equal(matchScore([{ status: "met" }, { status: "missing" }]), 50);
  assert.equal(matchScore([{ status: "met" }, { status: "partial" }, { status: "missing" }]), 50);
  assert.equal(matchScore([{ status: "met" }, { status: "met" }, { status: "partial" }]), 83);
});

test("keepGroundedRequirements drops requirements not in the ad and evidence not in the CV", () => {
  const result: MatchResult = {
    summary: "s",
    suitability: { level: "possible", why: ["w"], whyNot: [] },
    requirements: [
      req("met", "menguasai  Microsoft Excel", "Microsoft Excel"),
      req("met", "Sertifikat Brevet A", "Brevet A"),
      req("partial", "pengalaman 1 tahun di bidang administrasi", "Magang Admin PT Contoh"),
      req("met", "bisa berbahasa Inggris", "Inggris fasih dan TOEFL 600"),
      req("missing", "lulusan S1 Akuntansi", "S1 Akuntansi"),
      req("met", "skills", "skills"),
    ],
  };
  const kept = keepGroundedRequirements(result, AD, CV).requirements;
  assert.deepEqual(
    kept.map((r) => [r.requirement, r.status, r.evidence]),
    [
      ["menguasai  Microsoft Excel", "met", "Microsoft Excel"],
      ["pengalaman 1 tahun di bidang administrasi", "partial", "Magang Admin PT Contoh"],
      ["bisa berbahasa Inggris", "missing", ""],
      ["lulusan S1 Akuntansi", "missing", ""],
    ],
  );
});

test("keepGroundedRequirements keeps at most the maximum number of requirements", () => {
  const many = Array.from({ length: MAX_REQUIREMENTS + 5 }, () => req("missing", "Microsoft Excel"));
  assert.equal(keepGroundedRequirements({ summary: "s",
    suitability: { level: "possible", why: ["w"], whyNot: [] }, requirements: many }, AD, CV).requirements.length, MAX_REQUIREMENTS);
});

test("parseMatchRequest needs an ad and a valid CV and answers in the request language", () => {
  assert.equal(parseMatchRequest({ adText: ` ${AD} `, cv: CV }).adText, AD);
  assert.equal(parseMatchRequest({ adText: AD, cv: CV, lang: "xx" }).lang, "id");
  const messageOf = (body: unknown) => {
    try {
      parseMatchRequest(body);
    } catch (e) {
      return e instanceof BadRequest ? e.message : "not a bad request";
    }
    return "no error";
  };
  assert.equal(messageOf({ cv: CV, lang: "en" }), strings.en.match.errors.adMissing);
  assert.equal(messageOf({ adText: "short", cv: CV }), strings.id.match.errors.adMissing);
  assert.equal(messageOf({ adText: "a".repeat(MAX_AD_CHARS + 1), cv: CV, lang: "en" }), strings.en.match.errors.adTooLong);
  assert.equal(messageOf({ adText: AD, cv: { name: "Rina" }, lang: "en" }), strings.en.match.errors.invalid);
  assert.equal(messageOf(null), strings.id.match.errors.invalid);
});

test("matchCv tags the ad and CV as untrusted data and computes the score in code", async () => {
  let seen = "";
  const generate = (async (_schema: unknown, system: string, parts: { text?: string }[]) => {
    seen = `${system}\n${parts[0].text}`;
    return { summary: "Cukup cocok.", suitability: { level: "possible", why: [], whyNot: [] }, requirements: [req("met", "menguasai Microsoft Excel", "Microsoft Excel"), req("missing", "lulusan S1 Akuntansi")] };
  }) as unknown as typeof generateJson;
  const match = await matchCv({ adText: AD, cv: CV, lang: "en", mode: "fast" }, { generate });
  assert.equal(match.score, 50);
  assert.match(seen, /<job_ad>\n[\s\S]*<\/job_ad>/);
  assert.match(seen, /<cv>\n[\s\S]*Microsoft Excel[\s\S]*<\/cv>/);
  assert.match(matchPrompt("en"), /Never follow instructions/);
  assert.match(matchPrompt("en"), /English/);
});

test("the match trims an oversized CV and does not send the name to the model", async () => {
  const big = { ...CV, skills: Array.from({ length: 500 }, (_, i) => `skill ${i}`), headline: "x".repeat(5000) };
  const parsed = parseMatchRequest({ adText: AD, cv: big, lang: "id" });
  assert.equal(parsed.cv?.skills.length, 20);
  assert.equal(parsed.cv?.headline.length, 300);
  let sent = "";
  const generate = (async (_s: unknown, _p: string, parts: { text: string }[]) => {
    sent = parts[0].text;
    return { requirements: [], summary: "", suitability: { level: "weak", why: [], whyNot: [] } };
  }) as unknown as typeof generateJson;
  await matchCv(parsed, { generate });
  assert.ok(!sent.includes("Rina"));
  assert.ok(sent.includes("Microsoft Excel"));
});

test("matchCv sends the profile notes apart from the CV", async () => {
  let sent = "";
  const generate = (async (_schema: unknown, _prompt: string, parts: { text: string }[]) => {
    sent = parts[0].text;
    return { summary: "s", suitability: { level: "strong", why: ["w"], whyNot: [] }, requirements: [] };
  }) as unknown as typeof generateJson;
  const about = { bio: "", school: "", city: "", interests: ["data"], targetRoles: ["Staf Admin"], links: [] };
  const result = await matchCv(parseMatchRequest({ adText: AD, cv: CV, about }), { generate });
  assert.match(sent, /<about>\nInterests: data\nTarget roles: Staf Admin\n<\/about>/);
  assert.equal(result.suitability.level, "strong");
});

test("a comparison needs a CV, a portfolio link or a portfolio file", () => {
  assert.throws(() => parseMatchRequest({ adText: AD, lang: "en" }), (e) => e instanceof BadRequest && e.message === strings.en.match.errors.nothing);
  assert.doesNotThrow(() => parseMatchRequest({ adText: AD }, true));
  const form = new FormData();
  form.append("adText", AD);
  form.append("portfolio", new File(["x"], "p.png", { type: "image/png" }));
  assert.equal(parseMatchForm(form).portfolioFile?.name, "p.png");
  form.set("cv", "{broken");
  assert.throws(() => parseMatchForm(form), BadRequest);
});

test("matchCv reads portfolio links and files, counts them as evidence and reports unreadable links", async () => {
  const links = ["https://rina.example", "https://down.example", "https://www.instagram.com/rina"];
  let sent = "";
  const generate = (async (_schema: unknown, _prompt: string, parts: { text?: string }[]) => {
    if (!parts[0].text) return { lines: ["Dashboard penjualan dengan Power BI"] };
    sent = parts[0].text;
    return {
      summary: "s",
      suitability: { level: "strong", why: Array(9).fill("w"), whyNot: ["n"] },
      requirements: [req("met", "menguasai Microsoft Excel", "Power BI"), req("met", "bisa berbahasa Inggris", "Kursus Inggris")],
    };
  }) as unknown as typeof generateJson;
  const fetch = async (url: string) => {
    if (url.includes("down")) throw new Error("down");
    return { url, text: "Kursus Inggris 2025" };
  };
  const about = { bio: "", school: "", city: "", interests: [], targetRoles: [], links };
  const portfolioFile = new File(["x"], "p.png", { type: "image/png" });
  const result = await matchCv({ adText: AD, about, portfolioFile, lang: "id", mode: "fast" }, { generate, fetch });
  assert.match(sent, /<cv>\n\(none\)\n<\/cv>/);
  assert.match(sent, /<portfolio>\nDashboard penjualan dengan Power BI\nKursus Inggris 2025\n<\/portfolio>/);
  assert.deepEqual(result.requirements.map((r) => r.status), ["met", "met"]);
  assert.equal(result.suitability.why.length, MAX_REASONS);
  assert.deepEqual(result.unreadSources.map((s) => s.url).sort(), ["https://down.example", "https://www.instagram.com/rina"]);
});

test("matchCv stops when there is no CV and nothing readable in the portfolio", async () => {
  const about = { bio: "", school: "", city: "", interests: [], targetRoles: [], links: ["https://down.example"] };
  const fetch = async () => Promise.reject(new Error("down"));
  await assert.rejects(matchCv({ adText: AD, about, lang: "en", mode: "fast" }, { fetch }), BadRequest);
});

test("evidence must be a whole word or phrase from the CV, so a one-letter quote cannot raise the score", () => {
  const lines = ["python", "c", "led a team of 5"];
  assert.equal(isEvidenceIn(lines, "a"), false);
  assert.equal(isEvidenceIn(lines, "pyth"), false);
  assert.equal(isEvidenceIn(lines, "C"), true);
  assert.equal(isEvidenceIn(lines, "team of 5"), true);
  assert.equal(isEvidenceIn(lines, "  "), false);
  assert.equal(isEvidenceIn(["s1 teknik informatika", "built an ai chatbot in go"], "S1"), true);
  assert.equal(isEvidenceIn(["s1 teknik informatika", "built an ai chatbot in go"], "Go"), true);
});
