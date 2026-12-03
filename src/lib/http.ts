import { AI_BUSY_MESSAGE, type Mode } from "./ai/generate.ts";

export type Lang = "id" | "en";

export const MAX_UPLOAD = 8 * 1024 * 1024;
export const MAX_FORM_BYTES = MAX_UPLOAD + 1024 * 1024;
export const UPLOAD_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

export type ErrorCode =
  | "fileMissing" | "fileEmpty" | "fileType" | "fileSize" | "signIn" | "busy" | "rateLimited" | "unknown"
  | "pdfLocked" | "pdfCorrupt" | "pdfTooLong" | "noClauses" | "adTooShort" | "badRequest" | "nothingRead" | `link_${string}`;

export class BadRequest extends Error {
  code?: ErrorCode;
  constructor(message: string, code?: ErrorCode) {
    super(message);
    this.code = code;
  }
}

export class SignInNeeded extends BadRequest {
  constructor() {
    super("Sign in first", "signIn");
  }
}

export const langOf = (v: unknown): Lang => (v === "en" ? "en" : "id");
export const modeOf = (v: unknown): Mode => (v === "smart" ? "smart" : "fast");

export const allowedMode = (mode: Mode, smartAllowed: boolean): Mode => (smartAllowed ? mode : "fast");

export async function readCappedBytes(req: Request, maxBytes: number): Promise<Buffer | null> {
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes) return null;
  if (!req.body) return Buffer.alloc(0);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function readCappedText(req: Request, maxBytes: number): Promise<string | null> {
  const bytes = await readCappedBytes(req, maxBytes);
  return bytes ? new TextDecoder().decode(bytes) : null;
}

export async function bufferedRequest(req: Request, maxBytes = MAX_FORM_BYTES): Promise<Request> {
  const bytes = await readCappedBytes(req, maxBytes);
  if (!bytes) throw new BadRequest("The upload is larger than 8 MB", "fileSize");
  return new Request(req.url, { method: req.method, headers: req.headers, body: new Uint8Array(bytes) });
}

export function checkFile(file: unknown, label: string): File {
  if (!(file instanceof File)) throw new BadRequest(`${label}: file is missing`, "fileMissing");
  if (file.size === 0) throw new BadRequest(`${label}: the file is empty`, "fileEmpty");
  if (!UPLOAD_TYPES.includes(file.type)) throw new BadRequest(`${label}: use PDF, PNG, JPG or WEBP`, "fileType");
  if (file.size > MAX_UPLOAD) throw new BadRequest(`${label}: file is larger than 8 MB`, "fileSize");
  return file;
}

export function handle<Args extends unknown[]>(fn: (req: Request, ...args: Args) => Promise<unknown>) {
  return async (req: Request, ...args: Args) => {
    try {
      return Response.json(await fn(req, ...args));
    } catch (e) {
      const status = e instanceof SignInNeeded ? 401 : e instanceof BadRequest ? 400 : 500;
      if (status === 500) console.error(e);
      const busy = e instanceof Error && e.message === AI_BUSY_MESSAGE;
      const safeToShow = e instanceof BadRequest || busy;
      const message = safeToShow ? e.message : "Something went wrong. Try again.";
      const code = e instanceof BadRequest ? e.code : busy ? "busy" : "unknown";
      return Response.json(code ? { error: message, code } : { error: message }, { status });
    }
  };
}
