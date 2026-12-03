import { test } from "node:test";
import assert from "node:assert/strict";
import PDFDocument from "pdfkit";
import { analyzeContract } from "../src/lib/ai/analyze.ts";
import type { generateJson } from "../src/lib/ai/generate.ts";
import { BATCH_CHARS, BATCH_PASSAGES, MAX_ROUNDS, batches, passagePrompt, reviewPassages } from "../src/lib/ai/review.ts";
import { BadRequest } from "../src/lib/http.ts";
import { extractPdf, MAX_PAGES } from "../src/lib/review/extract.ts";
import { MAX_SEGMENT_CHARS, pageContinuations, segmentPages, type TextItem } from "../src/lib/review/segments.ts";

const line = (str: string, y: number, x = 0.1, height = 0.015): TextItem => ({ str, x, y, width: str.length * 0.008, height });

function makePdf(pages: string[][]): Promise<File> {
  const doc = new PDFDocument({ size: "A4", autoFirstPage: false });
  const chunks: Buffer[] = [];
  const done = new Promise<File>((resolve) => doc.on("end", () => resolve(new File([new Uint8Array(Buffer.concat(chunks))], "k.pdf", { type: "application/pdf" }))));
  doc.on("data", (c: Buffer) => chunks.push(c));
  for (const paragraphs of pages) {
    doc.addPage();
    for (const text of paragraphs) {
      doc.text(text);
      doc.moveDown(1.5);
    }
  }
  doc.end();
  return done;
}

test("segmentPages joins wrapped lines, splits on gaps and numbering, and keeps page order", () => {
  const first = [line("Pasal 1", 0.1), line("Pekerja menjalani masa", 0.118), line("percobaan.", 0.136), line("2. Upah dibayar", 0.154), line("Penutup", 0.4)];
  const segments = segmentPages([first, [line("Halaman dua", 0.1)]]);
  assert.deepEqual(
    segments.map((s) => [s.id, s.page, s.text, s.boxes.length]),
    [
      [1, 0, "Pasal 1 Pekerja menjalani masa percobaan.", 3],
      [2, 0, "2. Upah dibayar", 1],
      [3, 0, "Penutup", 1],
      [4, 1, "Halaman dua", 1],
    ],
  );
});

test("segmentPages starts a new passage at numbered subsections", () => {
  const lines = [line("1.7. Laporan", 0.1), line("Laporan disusun guru.", 0.118), line("1.8 Pertemuan", 0.136), line("2.1.3) Cuti", 0.154), line("Rp1.500.000 dibayar", 0.172)];
  assert.deepEqual(
    segmentPages([lines]).map((s) => s.text),
    ["1.7. Laporan Laporan disusun guru.", "1.8 Pertemuan", "2.1.3) Cuti Rp1.500.000 dibayar"],
  );
});

test("segmentPages joins pieces on one line and limits the length of a passage", () => {
  const pieces = [line("Upah", 0.1, 0.1), line("pokok", 0.1, 0.2)];
  assert.equal(segmentPages([pieces])[0].text, "Upah pokok");
  const long = Array.from({ length: 100 }, (_, i) => line("kata ".repeat(10).trim(), 0.01 + i * 0.016));
  const split = segmentPages([long]);
  assert.ok(split.length > 1);
  assert.ok(split.every((s) => s.text.length <= MAX_SEGMENT_CHARS));
  assert.equal(split.flatMap((s) => s.boxes).length, 100);
});

const segments = Array.from({ length: 70 }, (_, i) => ({ id: i + 1, page: 0, text: `Klausul ${i + 1}`, boxes: [] }));
const passage = (id: number) => ({ id, verdict: "green" as const, title: "t", ruleId: "other", explanation: "e", questionToAsk: "" });
const idsIn = (parts: { text?: string }[]) => [...(parts[0].text ?? "").matchAll(/<passage id="(\d+)">/g)].map((m) => Number(m[1]));

test("batches cover every passage once within the size limits", () => {
  const out = batches(segments);
  assert.deepEqual(out.flat().map((s) => s.id), segments.map((s) => s.id));
  assert.ok(out.every((b) => b.length <= BATCH_PASSAGES));
  const big = segments.map((s) => ({ ...s, text: "x".repeat(MAX_SEGMENT_CHARS) }));
  assert.ok(batches(big).every((b) => b.length * MAX_SEGMENT_CHARS <= BATCH_CHARS));
});

test("reviewPassages asks again for skipped passages until all are answered", async () => {
  const asked: number[][] = [];
  const generate = (async (_s: unknown, _p: string, parts: { text?: string }[]) => {
    const ids = idsIn(parts);
    asked.push(ids);
    const skip = asked.length <= 3;
    return { passages: [...ids.filter((id) => !skip || id % 2 === 0).map(passage), passage(999)] };
  }) as unknown as typeof generateJson;
  const found = await reviewPassages(segments, "p", "fast", generate);
  assert.equal(found.size, 70);
  assert.equal(found.has(999), false);
  assert.ok(asked.length > 3);
});

test("reviewPassages gives up after the last round and leaves the passage unanswered", async () => {
  let calls = 0;
  const generate = (async (_s: unknown, _p: string, parts: { text?: string }[]) => {
    calls++;
    return { passages: idsIn(parts).filter((id) => id !== 5).map(passage) };
  }) as unknown as typeof generateJson;
  const found = await reviewPassages(segments.slice(0, 6), "p", "fast", generate);
  assert.equal(found.has(5), false);
  assert.equal(calls, MAX_ROUNDS);
  assert.match(passagePrompt("en", "PKWT"), /never skip one/);
});

const fakeAi = (skip = -1) =>
  (async (_schema: unknown, system: string, parts: { text?: string }[]) => {
    if (system.startsWith("You read")) return { contractType: "PKWT", monthlyWage: null, city: null, province: null, durationMonths: 36 };
    if (system.startsWith("You sum up")) return { summary: "s", negotiationMessage: "m" };
    const text = parts[0].text ?? "";
    return {
      passages: [...text.matchAll(/<passage id="(\d+)">([^<]*)<\/passage>/g)]
        .map(([, id, body]) => ({
          ...passage(Number(id)),
          verdict: body.startsWith("PERJANJIAN") ? ("none" as const) : body.includes("percobaan") ? ("red" as const) : ("green" as const),
          ruleId: body.includes("percobaan") ? "pkwt-probation" : "other",
        }))
        .filter((p) => p.id !== skip),
    };
  }) as unknown as typeof generateJson;

const noRelated = async (texts: string[]) => texts.map(() => null);

test("a multi-page text PDF comes back with every passage placed on its page", async () => {
  const pages = Array.from({ length: 8 }, (_, p) => [`PERJANJIAN halaman ${p + 1}`, `Pekerja menjalani masa percobaan selama 3 bulan, bagian ${p + 1}.`, `Cuti tahunan diberikan, bagian ${p + 1}.`]);
  const file = await makePdf(pages);
  const out = await analyzeContract(file, "id", "fast", fakeAi(), noRelated);
  assert.equal(out.document?.pages.length, 8);
  assert.equal(out.document?.segments.length, 24);
  assert.ok(out.document?.segments.every((s) => s.checked && s.boxes.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.width <= 1.01 && b.y + b.height <= 1.01)));
  assert.equal(out.clauses.length, 16);
  assert.equal(out.document?.segments.filter((s) => s.clause === null).length, 8);
  assert.equal(out.clauses[0].text, "Pekerja menjalani masa percobaan selama 3 bulan, bagian 1.");
  assert.equal(out.clauses[0].source, "UU 27/2026 Pasal 86");
  assert.equal(out.numberChecks[0].verdict, "red");
});

test("a passage the model never answers is reported as unchecked", async () => {
  const file = await makePdf([["Satu klausul.", "Dua klausul."]]);
  const out = await analyzeContract(file, "id", "fast", fakeAi(2), noRelated);
  assert.deepEqual(out.document?.segments.map((s) => s.checked), [true, false]);
});

test("a contract over the page limit is refused instead of partly checked", async () => {
  const file = await makePdf(Array.from({ length: MAX_PAGES + 1 }, () => ["x"]));
  assert.equal((await extractPdf(new Uint8Array(await file.arrayBuffer()))).tooLong, true);
  await assert.rejects(analyzeContract(file, "en", "fast", fakeAi(), noRelated), BadRequest);
});

test("a PDF without readable text falls back to the whole file check", async () => {
  const file = await makePdf([[]]);
  let sentFile = false;
  const generate = (async (_s: unknown, _p: string, parts: { inlineData?: unknown }[]) => {
    sentFile = Boolean(parts[0].inlineData);
    const clause = { title: "t", text: "Upah dibayar bulanan.", verdict: "green", ruleId: "other", explanation: "e", questionToAsk: "" };
    return { contractType: "unknown", summary: "s", monthlyWage: null, city: null, province: null, durationMonths: null, clauses: [clause], negotiationMessage: "" };
  }) as unknown as typeof generateJson;
  const out = await analyzeContract(file, "id", "fast", generate, noRelated);
  assert.equal(sentFile, true);
  assert.equal(out.document, undefined);
});

test("a clause that runs over a page break is checked once, as one clause on both pages", async () => {
  const pages = [["Pasal 1", "Pekerja menjalani masa percobaan selama tiga bulan dan selama masa itu"], ["upah dibayar penuh setiap bulan.", "Pasal 2", "Cuti tahunan diberikan."]];
  const file = await makePdf(pages);
  const pdf = await extractPdf(new Uint8Array(await file.arrayBuffer()));
  const carried = pdf.segments.find((s) => s.text.startsWith("upah dibayar"));
  assert.ok(carried);
  assert.equal(pageContinuations(pdf.segments).get(carried.id), carried.id - 1);
  const out = await analyzeContract(file, "id", "fast", fakeAi(), noRelated);
  const split = out.clauses.filter((c) => c.text.includes("percobaan"));
  assert.equal(split.length, 1);
  assert.match(split[0].text, /selama masa itu upah dibayar penuh/);
  const onPages = out.document?.segments.filter((s) => s.clause === out.clauses.indexOf(split[0])).map((s) => s.page);
  assert.deepEqual(onPages, [0, 1]);
});

test("page footers and running headers do not stop a clause being joined over a page break", () => {
  const head = "Pekerja menjalani masa percobaan selama tiga bulan dan";
  const header = line("PT Maju Jaya - Perjanjian Kerja", 0.02);
  const segments = segmentPages([
    [header, line(head, 0.1), line("Halaman 1 dari 2", 0.95)],
    [header, line("selama masa itu upah dibayar penuh.", 0.1), line("2", 0.95)],
  ]);
  const tail = segments.find((s) => s.text.startsWith("selama masa"));
  const first = segments.find((s) => s.text === head);
  assert.ok(tail && first);
  assert.deepEqual([...pageContinuations(segments)], [[tail.id, first.id]]);
});

test("a new page that starts with a capital or a numbered clause is not joined to the last page", () => {
  const segments = segmentPages([[line("Pekerja menjalani masa percobaan selama tiga bulan dan", 0.1)], [line("Pasal 2 Upah", 0.1)], [line("dibayar.", 0.1)]]);
  assert.equal(pageContinuations(segments).size, 0);
});

test("a scanned page in a text contract is read from the file and listed without highlights", async () => {
  const file = await makePdf([["Pasal 1", "Pekerja berhak atas upah bulanan."], []]);
  const text = fakeAi();
  const sent: boolean[] = [];
  const generate = (async (schema: unknown, system: string, parts: { text?: string; inlineData?: unknown }[], mode: "fast") => {
    if (!system.startsWith("You read the scanned")) return (text as unknown as (...a: unknown[]) => unknown)(schema, system, parts, mode);
    sent.push(Boolean(parts[0].inlineData));
    assert.match(system, /counting from 1: 2\./);
    const clause = { title: "t", text: "Ijazah ditahan.", verdict: "red", ruleId: "document-holding", explanation: "e", questionToAsk: "q" };
    return { clauses: [{ ...clause, page: 2 }, { ...clause, text: "from a text page", page: 1 }] };
  }) as unknown as typeof generateJson;
  const out = await analyzeContract(file, "id", "fast", generate, noRelated);
  assert.deepEqual(sent, [true]);
  assert.equal(out.clauses.filter((c) => c.text === "Ijazah ditahan.").length, 1);
  assert.equal(out.clauses.some((c) => c.text === "from a text page"), false);
  assert.deepEqual(out.document?.segments.filter((s) => s.page === 1).map((s) => s.boxes), [[]]);
});
