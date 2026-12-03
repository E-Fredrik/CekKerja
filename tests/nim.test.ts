import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import PDFDocument from "pdfkit";
import { MAX_IMAGES, fillGaps, nimModels, pdfContent, type AnswerSchema } from "../src/lib/ai/nim.ts";
import { AdResult, ContractResult } from "../src/lib/ai/schemas.ts";
import { aiProvider, embedTexts, generateJson } from "../src/lib/ai/generate.ts";

const VISION = "nvidia/nemotron-3.5-super-vl-120b-a12b";
const ULTRA = "nvidia/nemotron-3-ultra-550b-a55b";
const Answer = z.object({ ok: z.boolean() });
const realFetch = globalThis.fetch;
const saved = { ...process.env };

afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...saved };
});

function pdf(pages: string[]): Promise<Uint8Array> {
  const doc = new PDFDocument({ autoFirstPage: false });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  for (const text of pages) {
    doc.addPage();
    if (text) doc.text(text);
    else doc.rect(50, 50, 200, 200).fill("black");
  }
  doc.end();
  return new Promise((resolve) => doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks)))));
}

function fakeNim(content: string[]) {
  const bodies: { model: string; messages: { content: unknown }[] }[] = [];
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(init.body as string));
    return Response.json({ choices: [{ message: { content: content.shift() ?? "" } }] });
  }) as typeof fetch;
  process.env.AI_PROVIDER = "nim";
  process.env.NVIDIA_API_KEY = "test-key";
  delete process.env.NIM_MODEL;
  delete process.env.NIM_FAST_MODEL;
  return bodies;
}

test("AI_PROVIDER nim selects NVIDIA with a smart model and a fast fallback", () => {
  process.env.AI_PROVIDER = " NIM ";
  delete process.env.NIM_MODEL;
  delete process.env.NIM_FAST_MODEL;
  assert.equal(aiProvider(), "nim");
  process.env.AI_PROVIDER = "deepseek";
  assert.equal(aiProvider(), "gemini");
  delete process.env.AI_PROVIDER;
  assert.equal(aiProvider(), "gemini");
  process.env.AI_PROVIDER = " NIM ";
  assert.deepEqual(nimModels("fast"), [VISION, VISION]);
  assert.deepEqual(nimModels("smart"), [ULTRA, VISION, VISION]);
});

test("thorough mode sends text to Ultra and images to the vision model", async () => {
  const bodies = fakeNim(['{"ok":true}', '{"ok":true}']);
  await generateJson(Answer, "system", [{ text: "hi" }], "smart");
  await generateJson(Answer, "system", [{ inlineData: { mimeType: "image/png", data: "aGk=" } }], "smart");
  assert.deepEqual(bodies.map((b) => b.model), [ULTRA, VISION]);
});

test("generateJson sends images inline, retries a blank answer and reads fenced JSON", async () => {
  const bodies = fakeNim(["", '```json\n{"ok":true}\n```']);
  const result = await generateJson(Answer, "system", [{ inlineData: { mimeType: "image/png", data: "aGk=" } }]);
  assert.deepEqual(result, { ok: true });
  assert.equal(bodies.length, 2);
  assert.deepEqual(bodies[0].messages[1].content, [{ type: "image_url", image_url: { url: "data:image/png;base64,aGk=" } }]);
});

test("pdfContent keeps text pages as text and turns blank-text pages into images", async () => {
  const content = await pdfContent(await pdf(["Gaji pokok", ""]));
  assert.deepEqual(content.map((c) => c.type), ["text", "text", "image_url"]);
  assert.match(JSON.stringify(content[0]), /Page 1:\\nGaji pokok/);
  assert.match(JSON.stringify(content[2]), /data:image\/jpeg;base64,.{100}/);
});

test("pdfContent refuses more scanned pages than one request can hold", async () => {
  await assert.rejects(pdfContent(await pdf(Array(MAX_IMAGES + 1).fill(""))), /scanned pages/);
});

function fakeNimEmbeddings(dimensions: number) {
  const calls: { url: string; body: { model: string; input: string[]; input_type: string } }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const body = JSON.parse(init.body as string);
    calls.push({ url, body });
    const data = body.input.map((_: string, index: number) => ({ index, embedding: Array(dimensions).fill(index) }));
    return Response.json({ data: data.reverse() });
  }) as typeof fetch;
  process.env.AI_PROVIDER = "nim";
  process.env.NVIDIA_API_KEY = "test-key";
  return calls;
}

test("embedTexts uses NVIDIA in nim mode, in batches, in the asked order", async () => {
  const calls = fakeNimEmbeddings(2048);
  const texts = Array.from({ length: 51 }, (_, i) => `text ${i}`);
  const vectors = await embedTexts(texts, "RETRIEVAL_DOCUMENT");
  assert.equal(vectors.length, 51);
  assert.deepEqual([vectors[0][0], vectors[49][0], vectors[50][0]], [0, 49, 0]);
  assert.deepEqual(calls.map((c) => c.body.input.length), [50, 1]);
  assert.equal(calls[0].url, "https://integrate.api.nvidia.com/v1/embeddings");
  assert.equal(calls[0].body.model, "nvidia/nemotron-3.5-embed-1b");
  assert.equal(calls[0].body.input_type, "passage");
  await embedTexts(["q"], "RETRIEVAL_QUERY");
  assert.equal(calls[2].body.input_type, "query");
});

test("embedTexts refuses vectors of the wrong size", async () => {
  fakeNimEmbeddings(768);
  await assert.rejects(embedTexts(["a"], "RETRIEVAL_QUERY"), /Embedding failed/);
});


test("fillGaps turns a null or missing text field into an empty string, and keeps nullable numbers null", () => {
  const schema = z.toJSONSchema(AdResult) as AnswerSchema;
  const answer = { summary: null, role: "Admin", flags: [{ quote: null, verdict: "red", ruleId: "x", explanation: "e", questionToAsk: null }], monthlyWage: null, wageQuote: null, province: null };
  const filled = AdResult.parse(fillGaps(answer, schema));
  assert.deepEqual([filled.summary, filled.role, filled.company, filled.inclusiveRewrite], ["", "Admin", "", ""]);
  assert.equal(filled.flags[0].quote, "");
  assert.equal(filled.flags[0].questionToAsk, "");
  assert.equal(filled.monthlyWage, null);
});

test("fillGaps fills a missing list, reaches inside lists and leaves good answers alone", () => {
  const schema = z.toJSONSchema(ContractResult) as AnswerSchema;
  const good = { contractType: "PKWT", summary: "s", monthlyWage: 1, city: null, province: null, durationMonths: 12, probationMonths: null, weeklyHours: null, annualLeaveDays: null, clauses: [{ title: "t", text: "x", verdict: "green", ruleId: "other", explanation: "e", questionToAsk: "" }], negotiationMessage: "m" };
  assert.deepEqual(fillGaps(good, schema), good);
  const gappy = fillGaps({ ...good, clauses: undefined, negotiationMessage: null, city: undefined }, schema) as typeof good;
  assert.deepEqual(gappy.clauses, []);
  assert.equal(gappy.negotiationMessage, "");
  assert.equal(gappy.city, undefined);
});
