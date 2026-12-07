import { buildReport, pdfFileName } from "../pdf/report.ts";
import { renderResultPdf } from "../pdf/render.ts";
import type { EmailRequest } from "./result-request.ts";
import { summarizeResult } from "../summary/summarize.ts";
import { resultAttachedTemplate, type Tally } from "./templates.ts";
import type { MailPayload } from "./send.ts";

export { EmailRequest, MAX_ITEMS } from "./result-request.ts";
export const MAX_EMAIL_REQUEST_BYTES = 900 * 1024;

function tallyOf(request: EmailRequest): Tally | undefined {
  if (request.kind === "interview") return undefined;
  const items = request.kind === "contract" ? request.result.clauses : request.result.flags;
  const count = (verdict: keyof Tally) => items.filter((item) => item.verdict === verdict).length;
  return { red: count("red"), yellow: count("yellow"), green: count("green") };
}

export async function buildEmail(request: EmailRequest): Promise<{ to: string; mail: MailPayload }> {
  const attachment = { filename: pdfFileName(request.kind), content: await renderResultPdf(request), contentType: "application/pdf" };
  const mail = resultAttachedTemplate(buildReport(request).subject, request.lang, attachment.filename, tallyOf(request), summarizeResult(request));
  return { to: request.to, mail: { ...mail, attachments: [attachment] } };
}

export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return function allow(key: string, now = Date.now()): boolean {
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000) hits.delete(hits.keys().next().value as string);
    return true;
  };
}
