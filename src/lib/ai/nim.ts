import type { Part } from "@google/genai";

const BASE_URL = "https://integrate.api.nvidia.com/v1";
const VISION = "nvidia/nemotron-3.5-super-vl-120b-a12b";
const TEXT_ONLY = "nvidia/nemotron-3-ultra-550b-a55b";
const TIMEOUT_MS = 120_000;
const TEXT_ONLY_TIMEOUT_MS = 180_000;
const MAX_OUTPUT_TOKENS = 16_000;
export const MAX_IMAGES = 12;
export const NIM_EMBED_MODEL = "nvidia/nemotron-3.5-embed-1b";
export const NIM_EMBED_DIMENSIONS = 2048;
const EMBED_BATCH = 50;
const MAX_PAGE_PIXELS = 1600;

export function nimModels(mode: "fast" | "smart"): string[] {
  const fast = process.env.NIM_FAST_MODEL?.trim() || VISION;
  if (mode === "fast") return [fast, fast];
  return [process.env.NIM_MODEL?.trim() || TEXT_ONLY, fast, fast];
}

type CanvasFactory = { create(width: number, height: number): { canvas: HTMLCanvasElement & { toBuffer(type: "image/jpeg"): Buffer } } };
type Content = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };

const image = (mimeType: string, data: string): Content => ({ type: "image_url", image_url: { url: `data:${mimeType};base64,${data}` } });

export async function pdfContent(data: Uint8Array): Promise<Content[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  const task = pdfjs.getDocument({ data, verbosity: 0, useSystemFonts: false, wasmUrl: `${process.cwd()}/node_modules/pdfjs-dist/wasm/` });
  try {
    const pdf = await task.promise;
    const content: Content[] = [];
    let images = 0;
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const text = (await page.getTextContent()).items
        .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : ""))
        .join("")
        .trim();
      if (text) {
        content.push({ type: "text", text: `Page ${number}:\n${text}` });
        continue;
      }
      if (++images > MAX_IMAGES) throw new Error(`NVIDIA reads at most ${MAX_IMAGES} scanned pages in one request`);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: MAX_PAGE_PIXELS / Math.max(size.width, size.height) });
      const { canvas } = (pdf.canvasFactory as CanvasFactory).create(Math.ceil(viewport.width), Math.ceil(viewport.height));
      await page.render({ canvas, viewport }).promise;
      content.push({ type: "text", text: `Page ${number}:` }, image("image/jpeg", canvas.toBuffer("image/jpeg").toString("base64")));
    }
    return content;
  } finally {
    await task.destroy();
  }
}

async function toContent(part: Part): Promise<Content[]> {
  if (!part.inlineData) return [{ type: "text", text: part.text ?? "" }];
  const { mimeType = "application/pdf", data = "" } = part.inlineData;
  if (mimeType.startsWith("image/")) return [image(mimeType, data)];
  return pdfContent(new Uint8Array(Buffer.from(data, "base64")));
}

async function post(path: string, body: unknown, timeoutMs: number): Promise<unknown> {
  const key = process.env.NVIDIA_API_KEY?.trim();
  if (!key) throw new Error("NVIDIA_API_KEY is not set. Add it to .env.local.");
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw Object.assign(new Error(`NVIDIA answered with status ${res.status}`), { status: res.status });
  return res.json();
}

export async function nimEmbed(texts: string[], inputType: "query" | "passage"): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const input = texts.slice(i, i + EMBED_BATCH);
    const res = (await post("/embeddings", { model: NIM_EMBED_MODEL, input, input_type: inputType, encoding_format: "float" }, TIMEOUT_MS)) as {
      data?: { index: number; embedding: number[] }[];
    };
    vectors.push(...(res.data ?? []).sort((a, b) => a.index - b.index).map((item) => item.embedding));
  }
  if (vectors.length !== texts.length || vectors.some((v) => v.length !== NIM_EMBED_DIMENSIONS)) throw new Error("Embedding failed");
  return vectors;
}

export type AnswerSchema = { type?: string; properties?: Record<string, AnswerSchema>; required?: string[]; items?: AnswerSchema; anyOf?: AnswerSchema[] };

export function fillGaps(value: unknown, schema: AnswerSchema): unknown {
  const inner = schema.anyOf?.find((option) => option.type !== "null") ?? schema;
  const nullable = schema.type === "null" || Boolean(schema.anyOf?.some((option) => option.type === "null"));
  if (value === null || value === undefined) {
    if (nullable) return value;
    if (inner.type === "string") return "";
    return inner.type === "array" ? [] : value;
  }
  if (Array.isArray(value)) return inner.items ? value.map((item) => fillGaps(item, inner.items as AnswerSchema)) : value;
  if (typeof value !== "object" || !inner.properties) return value;
  const record = value as Record<string, unknown>;
  const filled: Record<string, unknown> = { ...record };
  for (const [key, property] of Object.entries(inner.properties)) {
    if (key in record || inner.required?.includes(key)) filled[key] = fillGaps(record[key], property);
  }
  return filled;
}

export async function nimJson(model: string, jsonSchema: unknown, system: string, parts: Part[]): Promise<unknown> {
  const content = (await Promise.all(parts.map(toContent))).flat();
  const used = model === TEXT_ONLY && content.some((c) => c.type === "image_url") ? nimModels("fast")[0] : model;
  const body = {
    model: used,
    chat_template_kwargs: { enable_thinking: false },
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: `${system}\n\nAnswer with one json object only, no prose, that matches this JSON Schema:\n${JSON.stringify(jsonSchema)}` },
      { role: "user", content },
    ],
    max_tokens: MAX_OUTPUT_TOKENS,
    temperature: 0.2,
  };
  const timeoutMs = used === TEXT_ONLY ? TEXT_ONLY_TIMEOUT_MS : TIMEOUT_MS;
  const json = (await post("/chat/completions", body, timeoutMs)) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content ?? "";
  return fillGaps(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)), jsonSchema as AnswerSchema);
}
