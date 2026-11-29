import type { Part } from "@google/genai";

const BASE_URL = "https://api.deepseek.com";
const FLASH = "deepseek-flash";
const CHAT_TIMEOUT_MS = 90_000;
const FILE_TIMEOUT_MS = 120_000;
const FILE_LIFETIME_SECONDS = 3600;
const MAX_OUTPUT_TOKENS = 16_000;

export function deepseekModels(mode: "fast" | "smart", withDocument = false): string[] {
  if (mode === "fast" || withDocument) return [FLASH, FLASH];
  return [process.env.DEEPSEEK_MODEL || "deepseek-v4-pro", FLASH, FLASH];
}

export const hasDocument = (parts: Part[]) => parts.some((p) => p.inlineData);

async function call(path: string, init: RequestInit, timeoutMs: number): Promise<unknown> {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) throw new Error("DEEPSEEK_API_KEY is not set. Add it to .env.local.");
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { ...init.headers, authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw Object.assign(new Error(`DeepSeek answered with status ${res.status}`), { status: res.status });
  return res.json();
}

async function toContent(part: Part, uploaded: string[]) {
  if (!part.inlineData) return { type: "text", text: part.text ?? "" };
  const { mimeType = "application/pdf", data = "" } = part.inlineData;
  if (mimeType.startsWith("image/")) return { type: "image_url", image_url: { url: `data:${mimeType};base64,${data}` } };
  const form = new FormData();
  form.append("purpose", "text_recognition");
  form.append("expires_after[anchor]", "created_at");
  form.append("expires_after[seconds]", String(FILE_LIFETIME_SECONDS));
  form.append("file", new Blob([Buffer.from(data, "base64")], { type: mimeType }), "document.pdf");
  const file = (await call("/files", { method: "POST", body: form }, FILE_TIMEOUT_MS)) as { id?: string };
  if (!file.id) throw new Error("DeepSeek did not accept the file");
  uploaded.push(file.id);
  return { type: "file", file_id: file.id };
}

export async function deepseekJson(model: string, jsonSchema: unknown, system: string, parts: Part[], mode: "fast" | "smart"): Promise<unknown> {
  const uploaded: string[] = [];
  try {
    const content = [];
    for (const part of parts) content.push(await toContent(part, uploaded));
    const body = {
      model,
      messages: [
        { role: "system", content: `${system}\n\nAnswer with one json object that matches this JSON Schema:\n${JSON.stringify(jsonSchema)}` },
        { role: "user", content },
      ],
      response_format: { type: "json_object" },
      thinking: { type: mode === "smart" ? "enabled" : "disabled" },
      max_tokens: MAX_OUTPUT_TOKENS,
      temperature: 0.2,
    };
    const res = (await call(
      "/chat/completions",
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
      CHAT_TIMEOUT_MS,
    )) as { choices?: { message?: { content?: string } }[] };
    return JSON.parse(res.choices?.[0]?.message?.content?.trim() ?? "");
  } finally {
    await Promise.all(
      uploaded.map((id) =>
        call(`/files/${encodeURIComponent(id)}`, { method: "DELETE" }, CHAT_TIMEOUT_MS).catch(() =>
          console.warn("DeepSeek file could not be deleted; it expires within an hour"),
        ),
      ),
    );
  }
}
