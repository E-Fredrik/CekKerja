import { loadPlanStatus } from "../../../lib/billing/plan.ts";
import { signedInUserId } from "../../../lib/cv/store.ts";
import { routeSupabase } from "../../../lib/db/server.ts";
import { allowedMode, BadRequest, bufferedRequest, handle } from "../../../lib/http.ts";
import { sealed } from "../../../lib/mail/seal.ts";
import { matchCv, parseMatchForm } from "../../../lib/match/match.ts";

export const POST = handle(async (req) => {
  const db = await routeSupabase();
  const userId = await signedInUserId(db);
  const form = await (await bufferedRequest(req)).formData().catch(() => {
    throw new BadRequest("Send the job ad, CV and portfolio as a form", "badRequest");
  });
  const input = parseMatchForm(form);
  const smartAllowed = input.mode === "smart" && (await loadPlanStatus(db!, userId)).isPremium;
  return sealed("match", await matchCv({ ...input, mode: allowedMode(input.mode, smartAllowed) }));
});
