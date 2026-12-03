import { GoogleGenAI, type Part } from "@google/genai";

const FAST = "gemini-flash-lite-latest";
const SMART = process.env.GEMINI_MODEL || "gemini-flash-latest";
export const modelsFor = (mode: "fast" | "smart") => (mode === "smart" ? [SMART, FAST, FAST] : [FAST, FAST]);
const TIMEOUT_MS = 60_000;

let client: GoogleGenAI | null = null;
function ai() {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set. Add it to .env.local.");
  return (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { timeout: TIMEOUT_MS } }));
}

export async function geminiJson(model: string, jsonSchema: Record<string, unknown>, system: string, parts: Part[]): Promise<unknown> {
  const res = await ai().models.generateContent({
    model,
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: system,
      responseMimeType: "application/json",
      responseJsonSchema: jsonSchema,
      temperature: 0.2,
    },
  });
  return JSON.parse(res.text ?? "");
}

export const EMBED_MODEL = "gemini-embedding-001";
export const EMBED_DIMENSIONS = 768;
const EMBED_BATCH = 100;

export async function geminiEmbed(texts: string[], task: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY"): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const res = await ai().models.embedContent({
      model: EMBED_MODEL,
      contents: texts.slice(i, i + EMBED_BATCH),
      config: { taskType: task, outputDimensionality: EMBED_DIMENSIONS },
    });
    vectors.push(...(res.embeddings ?? []).map((e) => e.values ?? []));
  }
  if (vectors.length !== texts.length || vectors.some((v) => v.length !== EMBED_DIMENSIONS)) throw new Error("Embedding failed");
  return vectors;
}
