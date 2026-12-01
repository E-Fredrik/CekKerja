import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import PDFDocument from "pdfkit";
import { MAX_IMAGES, nimModels, pdfContent } from "../src/lib/ai/nim.ts";
import { aiProvider, generateJson } from "../src/lib/ai/gemini.ts";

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
