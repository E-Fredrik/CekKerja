import { signedInUserId } from "../../../lib/cv/store.ts";
import { supabaseConfig } from "../../../lib/db/config.ts";
import { routeSupabase } from "../../../lib/db/server.ts";
import { clientKey, fail } from "../../../lib/auth/account-api.ts";
import { SignInNeeded, readCappedText } from "../../../lib/http.ts";
import { createRateLimiter, MAX_EMAIL_REQUEST_BYTES } from "../../../lib/mail/email-request.ts";
import { ResultRequest } from "../../../lib/mail/result-request.ts";
import { isUnchanged } from "../../../lib/mail/seal.ts";
import { renderResultPdf } from "../../../lib/pdf/render.ts";
import { pdfFileName } from "../../../lib/pdf/report.ts";

const allowIp = createRateLimiter(30, 10 * 60 * 1000);

async function requireSignInIfConfigured(): Promise<Response | null> {
  if (!supabaseConfig()) return null;
  try {
    await signedInUserId(await routeSupabase());
    return null;
  } catch (error) {
    return error instanceof SignInNeeded ? fail("signIn", 401) : fail("pdfFailed", 500);
  }
}

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_EMAIL_REQUEST_BYTES) return fail("tooLarge", 413);
  if (!allowIp(clientKey(req))) return fail("rateLimited", 429);

  let body: unknown;
  try {
    const raw = await readCappedText(req, MAX_EMAIL_REQUEST_BYTES);
    if (raw === null) return fail("tooLarge", 413);
    body = JSON.parse(raw);
  } catch {
    return fail("invalid", 400);
  }
  const parsed = ResultRequest.safeParse(body);
  if (!parsed.success) return fail("invalid", 400);

  const blocked = await requireSignInIfConfigured();
  if (blocked) return blocked;
  if (!isUnchanged(parsed.data)) return fail("changed", 400);

  try {
    const pdf = await renderResultPdf(parsed.data);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${pdfFileName(parsed.data.kind)}"`,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    console.error("result-pdf:", error instanceof Error ? error.message : error);
    return fail("pdfFailed", 500);
  }
}
