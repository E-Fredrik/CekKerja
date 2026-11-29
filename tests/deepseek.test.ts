import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { deepseekModels } from "../src/lib/ai/deepseek.ts";
import { aiProvider, generateJson } from "../src/lib/ai/gemini.ts";

const Answer = z.object({ ok: z.boolean() });
const realFetch = globalThis.fetch;
const saved = { ...process.env };

afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...saved };
});

type Call = { url: string; method: string; body: unknown };

function fakeDeepseek(content: string[] = ['{"ok":true}']) {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, method: init.method ?? "GET", body: typeof init.body === "string" ? JSON.parse(init.body) : init.body });
    if (url.endsWith("/files")) return Response.json({ id: "file-api-1" });
    if (url.includes("/files/")) return Response.json({ deleted: true });
    return Response.json({ choices: [{ message: { content: content.shift() ?? "" } }] });
  }) as typeof fetch;
  process.env.AI_PROVIDER = "deepseek";
  process.env.DEEPSEEK_API_KEY = "test-key";
  delete process.env.DEEPSEEK_MODEL;
  return calls;
}

test("Gemini stays the provider unless AI_PROVIDER says deepseek", () => {
  delete process.env.AI_PROVIDER;
  assert.equal(aiProvider(), "gemini");
  process.env.AI_PROVIDER = " DeepSeek ";
  assert.equal(aiProvider(), "deepseek");
  process.env.AI_PROVIDER = "other";
  assert.equal(aiProvider(), "gemini");
});

test("deepseekModels uses Flash for fast work and documents, and a stronger model for smart text", () => {
  delete process.env.DEEPSEEK_MODEL;
  assert.deepEqual(deepseekModels("fast"), ["deepseek-flash", "deepseek-flash"]);
  assert.equal(deepseekModels("smart")[0], "deepseek-v4-pro");
  assert.equal(deepseekModels("smart", true)[0], "deepseek-flash");
});

test("generateJson asks DeepSeek for JSON, sends images inline and retries a blank answer", async () => {
  const calls = fakeDeepseek(["   ", '{"ok":true}']);
  const warn = console.warn;
  console.warn = () => {};
  const out = await generateJson(Answer, "system", [{ text: "hello" }, { inlineData: { mimeType: "image/png", data: "eA==" } }]);
  console.warn = warn;
  assert.deepEqual(out, { ok: true });
  assert.equal(calls.length, 2);
  const body = calls[1].body as { model: string; response_format: unknown; thinking: unknown; messages: { content: unknown }[] };
  assert.equal(body.model, "deepseek-flash");
  assert.deepEqual(body.response_format, { type: "json_object" });
  assert.deepEqual(body.thinking, { type: "disabled" });
  assert.match(String(body.messages[0].content), /json object that matches this JSON Schema/);
  assert.deepEqual(body.messages[1].content, [
    { type: "text", text: "hello" },
    { type: "image_url", image_url: { url: "data:image/png;base64,eA==" } },
  ]);
});

test("generateJson uploads a PDF to DeepSeek, refers to it and deletes it", async () => {
  const calls = fakeDeepseek();
  await generateJson(Answer, "system", [{ inlineData: { mimeType: "application/pdf", data: "eA==" } }]);
  assert.deepEqual(calls.map((c) => `${c.method} ${c.url}`), [
    "POST https://api.deepseek.com/files",
    "POST https://api.deepseek.com/chat/completions",
    "DELETE https://api.deepseek.com/files/file-api-1",
  ]);
  assert.equal((calls[0].body as FormData).get("purpose"), "text_recognition");
  assert.deepEqual((calls[1].body as { messages: { content: unknown }[] }).messages[1].content, [{ type: "file", file_id: "file-api-1" }]);
});
